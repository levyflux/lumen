// Match notices to the actual bundle graph; the complete notices file remains
// distributed unchanged. Unknown dependencies conservatively retain every notice.
export function runtimeNotices(full,metafile){
 const third=Object.keys(metafile.inputs).filter(path=>/(?:^|\/)node_modules\//.test(path));
 if(!third.length)return '';
 if(third.some(path=>!/(?:^|\/)node_modules\/(?:d3-array|internmap)\//.test(path)))return full;
 const block=full.match(/d3-array 3\.2\.5\n([\s\S]*?)(?=\nd3-time )/)?.[1];
 if(!block)return full;
 return 'd3-array 3.2.5 / internmap 2.0.3\nCopyright 2021 Mike Bostock (internmap)\n'+block;
}
