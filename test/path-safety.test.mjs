import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {inside} from '../app/path-safety.mjs';

test('raíces Windows y UNC admiten sus archivos sin confundir otras unidades ni prefijos',()=>{
 for(const [root,file] of [
  ['E:\\','E:\\Tema.mp3'],['E:\\','E:\\'],['E:\\Música\\','e:\\música\\Álbum\\Tema.mp3'],
  ['\\\\servidor\\musica\\','\\\\servidor\\musica\\Tema.mp3'],['\\\\servidor\\musica','\\\\servidor\\musica\\Tema.mp3'],
  ['\\\\?\\E:\\','\\\\?\\E:\\Tema.mp3']
 ])assert.equal(inside(root,file,path.win32),true,JSON.stringify([root,file]));
 for(const [root,file] of [
  ['E:\\','F:\\Tema.mp3'],['E:\\Música','E:\\Música extra\\Tema.mp3'],['E:\\Música','E:\\Tema.mp3'],
  ['E:\\Música','E:\\Música\\..\\Tema.mp3'],['\\\\servidor\\musica\\','\\\\otro\\musica\\Tema.mp3'],
  ['\\\\servidor\\musica\\','\\\\servidor\\musica-extra\\Tema.mp3']
 ])assert.equal(inside(root,file,path.win32),false,JSON.stringify([root,file]));
});
test('raíz POSIX, separadores finales y directorios hermanos conservan el confinamiento',()=>{
 for(const [root,file] of [['/','/tmp/tema.mp3'],['/','/'],['/music/','/music/tema.mp3'],['/music','/music/álbum/tema.mp3']])assert.equal(inside(root,file,path.posix),true);
 for(const file of ['/music-extra/tema.mp3','/tema.mp3','/music/../tema.mp3'])assert.equal(inside('/music',file,path.posix),false);
});
