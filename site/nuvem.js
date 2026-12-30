// Conversa com o repositório privado de dados (pasta treino/).
// O relógio faz igual em relogio/nucleo/src/main/kotlin/treino/Nuvem.kt.
const REPO = 'vivicius/rede-afinidades-dados';
export class ChaveRecusada extends Error {}

const deB64 = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), c => c.charCodeAt(0)));
const paraB64 = txt => { const b = new TextEncoder().encode(txt); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };

export function criarNuvem({ api, chave }) {
  async function pedir(metodo, arquivo = '', corpo) {
    const r = await fetch(`${api}/repos/${REPO}/contents/treino${arquivo && '/' + arquivo}`, {
      method: metodo, cache: 'no-store', body: corpo && JSON.stringify(corpo),
      headers: { Authorization: 'Bearer ' + chave, Accept: 'application/vnd.github+json' },
    });
    if (r.status === 401 || r.status === 403) throw new ChaveRecusada('o GitHub recusou a chave');
    return r;
  }
  return {
    async listar() { // nome do arquivo → versão (sha). Pasta que ainda não existe = vazia
      const r = await pedir('GET'); if (r.status === 404) return {};
      if (!r.ok) throw new Error('GitHub respondeu ' + r.status);
      return Object.fromEntries((await r.json()).map(a => [a.name, a.sha]));
    },
    async baixar(arquivo) {
      const r = await pedir('GET', arquivo); if (!r.ok) throw new Error('GitHub respondeu ' + r.status);
      const j = await r.json(); return { dados: JSON.parse(deB64(j.content)), sha: j.sha };
    },
    async gravar(arquivo, dados, sha) { // devolve a versão nova, ou null se alguém gravou no meio
      const r = await pedir('PUT', arquivo, { message: 'treino: site', content: paraB64(JSON.stringify(dados)), ...(sha ? { sha } : {}) });
      if (r.status === 409 || r.status === 422) return null;
      if (r.status === 404) throw new ChaveRecusada('a chave não alcança o repositório de dados'); // é assim que o GitHub esconde o que é privado
      if (!r.ok) throw new Error('GitHub respondeu ' + r.status);
      return (await r.json()).content.sha;
    },
  };
}

// Puxa o que mudou, junta item por item e envia o que falta. O site cuida de todos os meses que existem.
export async function sincronizar(guarda, nuvem) {
  for (let volta = 0; volta < 4; volta++) {
    const la = await nuvem.listar(); let disputa = false;
    const deLa = Object.keys(la).filter(n => /^(plano|\d{4}-\d\d)\.json$/.test(n)).map(n => n.slice(0, -5));
    for (const nome of new Set([...deLa, ...guarda.nomes()])) {
      const versao = la[nome + '.json'];
      if (versao && versao !== guarda.sha(nome)) { const b = await nuvem.baixar(nome + '.json'); await guarda.receber(nome, b.dados, b.sha); }
      const meu = guarda.ler(nome);
      if (meu && (!versao || guarda.sujo(nome))) {
        const nova = await nuvem.gravar(nome + '.json', meu, versao ? guarda.sha(nome) : null);
        if (nova) await guarda.enviado(nome, meu, nova); else disputa = true;
      }
    }
    if (!disputa) return;
  }
  throw new Error('a nuvem está ocupada, tento de novo já já');
}
