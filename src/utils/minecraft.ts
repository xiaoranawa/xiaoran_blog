import { minecraft } from '../config';

// 官方玩家资料接口只能在服务端查，页面只需要两张贴图的 HTTPS 地址。
function textureUrl(url: string) {
  const match = /^https?:\/\/textures\.minecraft\.net\/texture\/([a-f0-9]{1,64})$/.exec(url);
  if (!match) throw new Error('贴图地址无效');
  return `https://textures.minecraft.net/texture/${match[1]}`;
}

async function getTextures() {
  try {
    const res = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${minecraft.uuid}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { properties } = await res.json();
    const entry = properties.find((p: { name: string }) => p.name === 'textures');
    const { textures } = JSON.parse(atob(entry.value));
    return {
      skin: textureUrl(textures.SKIN.url),
      cape: textures.CAPE ? textureUrl(textures.CAPE.url) : '',
      slim: textures.SKIN.metadata?.model === 'slim',
    };
  } catch (error) {
    console.warn('没能查询 Minecraft 皮肤，使用备用贴图', error);
    return minecraft.fallback;
  }
}

// 同一次构建里的所有页面共用这次查询。
export const minecraftTextures = getTextures();
