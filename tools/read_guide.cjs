// One source renderer for both Python validators and Node regression tests.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
module.exports = (file) => file && path.resolve(file)!==path.resolve(__dirname,'../docs/poe2/index.html')
 ? fs.readFileSync(file,'utf8')
 : execFileSync(process.env.PYTHON || (process.platform==='win32'?'python':'python3'),
    ['-B',path.join(__dirname,'render_guide.py')], {encoding:'utf8',maxBuffer:16*1024*1024});
