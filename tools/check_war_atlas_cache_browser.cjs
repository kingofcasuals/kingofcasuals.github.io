'use strict';
const assert=require('node:assert/strict');
const base=new URL('/',process.argv[2]);assert.equal(base.hostname,'127.0.0.1');
process.argv[2]=new URL('war-atlas/',base).href;
require('./check_war_atlas_cache_local_acceptance.cjs');
