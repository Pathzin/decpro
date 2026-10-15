import sharp from 'sharp';import{mkdirSync}from'node:fs';
mkdirSync('public/pwa',{recursive:true});
const icon=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" rx="90" fill="#314535"/><path d="M160 130h88c108 0 155 58 155 126s-47 126-155 126h-88zm64 58v136h24c63 0 89-25 89-68s-26-68-89-68z" fill="#fffdf8"/><circle cx="128" cy="350" r="18" fill="#d7b77e"/></svg>');
for(const size of[192,512])await sharp(icon).resize(size,size).png().toFile(`public/pwa/icon-${size}.png`);
const mark=await sharp(icon).resize(360,360).png().toBuffer();await sharp({create:{width:512,height:512,channels:4,background:'#314535'}}).composite([{input:mark,left:76,top:76}]).png().toFile('public/pwa/maskable-512.png');
