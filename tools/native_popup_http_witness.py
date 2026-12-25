"""Test-only loopback HTTP server with stock body/flush lifecycle witnesses."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from itertools import count
from pathlib import Path
import hashlib
import json
import sys
import threading
import time

ids=count(1)
lock=threading.Lock()

def emit(request_id,event,**data):
    with lock:
        print('GUIDE_HTTP_ROOT '+json.dumps(dict(id=request_id,event=event,at_ms=time.time_ns()//1_000_000,**data),sort_keys=True),file=sys.stderr,flush=True)

class WriterWitness:
    """Delegate every operation; never add a write/flush or change body bytes."""
    def __init__(self,writer,request_id):
        self.writer=writer
        self.request_id=request_id
        self.body=False
        self.body_bytes=0
        self.body_sha=hashlib.sha256()

    def __getattr__(self,name):
        return getattr(self.writer,name)

    def write(self,data):
        try:
            result=self.writer.write(data)
        except BaseException as exc:
            emit(self.request_id,'write-error',body=self.body,attempted=len(data),error=repr(exc))
            raise
        if self.body and isinstance(result,int):
            self.body_bytes+=result
            self.body_sha.update(data[:result])
        emit(self.request_id,'write-return',body=self.body,attempted=len(data),returned=result)
        return result

    def flush(self):
        try:
            result=self.writer.flush()
        except BaseException as exc:
            emit(self.request_id,'flush-error',error=repr(exc))
            raise
        emit(self.request_id,'flush-return')
        return result

class WitnessHandler(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.0'

    def do_GET(self):
        if self.path!='/':
            return super().do_GET()
        self.witness_id=next(ids)
        self.wfile=WriterWitness(self.wfile,self.witness_id)
        emit(self.witness_id,'request',path=self.path,client_port=self.client_address[1])
        return super().do_GET()

    def send_response(self,code,message=None):
        if hasattr(self,'witness_id'):
            emit(self.witness_id,'response',status=code)
        return super().send_response(code,message)

    def send_header(self,keyword,value):
        if hasattr(self,'witness_id') and keyword.lower() in ('content-length','content-type'):
            emit(self.witness_id,'header',name=keyword.lower(),value=value)
        return super().send_header(keyword,value)

    def end_headers(self):
        result=super().end_headers()
        if hasattr(self,'witness_id'):
            self.wfile.body=True
        return result

    def copyfile(self,source,outputfile):
        if not hasattr(self,'witness_id'):
            return super().copyfile(source,outputfile)
        start=source.tell()
        try:
            result=super().copyfile(source,outputfile)
        except BaseException as exc:
            emit(self.witness_id,'copy-error',source_bytes=source.tell()-start,body_write_bytes=outputfile.body_bytes,error=repr(exc))
            raise
        emit(self.witness_id,'copy-return',source_bytes=source.tell()-start,body_write_bytes=outputfile.body_bytes,body_sha256=outputfile.body_sha.hexdigest())
        return result

    def finish(self):
        try:
            result=super().finish()
        except BaseException as exc:
            if hasattr(self,'witness_id'):
                emit(self.witness_id,'finish-error',error=repr(exc))
            raise
        if hasattr(self,'witness_id'):
            emit(self.witness_id,'finish-return')
        return result

if __name__=='__main__':
    root=Path(sys.argv[1]).resolve(strict=True)
    data=(root/'index.html').read_bytes()
    # Refuse alternate product bytes; caller pins full product as well.
    assert len(data)==15610
    assert hashlib.sha256(data).hexdigest()=='766cfe4e3929564bf136d3f8c78090f8394984e76b85ca56ca4d67a506d355c8'
    emit(0,'server-index',length=len(data),sha256=hashlib.sha256(data).hexdigest())
    with ThreadingHTTPServer(('127.0.0.1',8765),partial(WitnessHandler,directory=str(root))) as server:
        server.serve_forever()
