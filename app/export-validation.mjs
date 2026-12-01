import { stat, open } from 'node:fs/promises';
import { hashFile } from './scanner.mjs';

// Deliberately never expose raw filesystem messages (which contain local paths).
export function sourceFailure(error) {
  const code=['ENOENT','ENOTDIR','EACCES','EPERM','EBUSY','EIO','ENODEV','ENXIO','SOURCE_OUTSIDE_LIBRARY'].includes(error?.code)?error.code:'UNKNOWN';
  const reason=code==='SOURCE_OUTSIDE_LIBRARY'?'outside_library':['ENOENT','ENOTDIR'].includes(code)?'not_found':['EACCES','EPERM'].includes(code)?'access_denied':code==='EBUSY'?'busy':'read_error';
  return {reason,code};
}

export async function inspectExportSource(source, track, original, resolve, {statFile=stat,openFile=open,readHash=hashFile}={}) {
  let file,info;
  try {
    file=await resolve(source,track.path);info=await statFile(file);
    if(!info.isFile())return {file,info,issue:{reason:'not_file'}};
    const handle=await openFile(file,'r');await handle.close();
    if(info.size!==track.size)return {file,info,issue:{reason:'size_changed'}};
    if(info.mtimeMs!==original?.mtime){
      if(!track.sha256)return {file,info,issue:{reason:'timestamp_unverified'}};
      if(await readHash(file)!==track.sha256)return {file,info,issue:{reason:'content_changed'}};
      // Do not approve a file that changed while its hash was being read.
      const after=await statFile(file);
      if(after.size!==info.size||after.mtimeMs!==info.mtimeMs)return {file,info,issue:{reason:'changed_during_check'}};
    }
    if(track.missing)return {file,info,issue:{reason:'marked_missing'}};
    if(track.error)return {file,info,issue:{reason:'scan_error'}};
    return {file,info};
  } catch(error) {return {file,info,issue:sourceFailure(error)};}
}
