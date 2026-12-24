'use strict';
require('./current_rune_art_native.cjs')(2,process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
