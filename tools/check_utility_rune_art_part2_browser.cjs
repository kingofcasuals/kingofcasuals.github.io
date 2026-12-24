'use strict';
require('./current_rune_art_native.cjs')(1,process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
