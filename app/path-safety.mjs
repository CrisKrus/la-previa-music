import path from 'node:path';

// realpath must be applied by filesystem callers before checking containment.
// path.relative handles drive/UNC roots, trailing separators and Windows casing.
export function inside(root,value,paths=path){
  const relative=paths.relative(root,value);
  return relative==='' || (!paths.isAbsolute(relative) && relative!=='..' && !relative.startsWith('..'+paths.sep));
}
