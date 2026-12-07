import { afterEach, describe, expect, it, vi } from 'vitest';
import { projectsSeed } from '../../../server/src/seed/projects.seed.js';
import snapshot from '../content/projects.snapshot.json';
import { getProject, getProjects } from './client.js';

afterEach(() => vi.unstubAllGlobals());

const apiProject = { slug: 'from-api', title: { fr: 'Depuis API', en: 'From API' }, order: 1 };
const okJson = (body) => ({ ok: true, status: 200, json: async () => body });
const stubFetch = (impl) => {
  const fn = vi.fn(impl);
  vi.stubGlobal('fetch', fn);
  return fn;
};

describe('snapshot', () => {
  it('snapshot egal au seed (9 projets, memes slugs, memes donnees)', () => {
    expect(snapshot).toHaveLength(9);
    expect(snapshot.map((p) => p.slug)).toEqual([...projectsSeed].sort((a, b) => a.order - b.order).map((p) => p.slug));
    expect(snapshot).toEqual(JSON.parse(JSON.stringify([...projectsSeed].sort((a, b) => a.order - b.order))));
  });
});

describe('getProjects', () => {
  it('succes : renvoie les donnees de l API (corps verifie, pas seulement le statut)', async () => {
    const fetchFn = stubFetch(async () => okJson({ items: [apiProject] }));
    const list = await getProjects();
    expect(list).toEqual([apiProject]);
    expect(fetchFn.mock.calls[0][0]).toBe('/api/projects');
  });

  it('repli snapshot si fetch rejette', async () => {
    stubFetch(async () => {
      throw new TypeError('network down');
    });
    const list = await getProjects();
    expect(list.map((p) => p.slug)).toEqual(snapshot.map((p) => p.slug));
  });

  it('repli snapshot si la reponse est non-OK', async () => {
    stubFetch(async () => ({ ok: false, status: 500, json: async () => ({ items: [apiProject] }) }));
    expect((await getProjects()).length).toBe(9);
  });

  it.each([
    ['sans items', {}],
    ['items vide', { items: [] }],
    ['slug manquant', { items: [{ title: { fr: 'a', en: 'b' } }] }],
    ['titre non bilingue', { items: [{ slug: 'x', title: { fr: 'a' } }] }],
    ['items non tableau', { items: 'oops' }],
  ])('repli snapshot si le corps est invalide (%s) malgre un statut 200', async (_n, body) => {
    stubFetch(async () => okJson(body));
    expect((await getProjects()).map((p) => p.slug)).toEqual(snapshot.map((p) => p.slug));
  });

  it('repli snapshot si le JSON est illisible', async () => {
    stubFetch(async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError('bad json');
      },
    }));
    expect((await getProjects()).length).toBe(9);
  });

  it('trie par order et ne laisse pas muter le snapshot', async () => {
    stubFetch(async () => {
      throw new Error('x');
    });
    const list = await getProjects();
    list.pop();
    expect((await getProjects()).length).toBe(9);
  });

  it('propage l annulation (AbortSignal)', async () => {
    const ctrl = new AbortController();
    stubFetch(async () => {
      ctrl.abort();
      throw new DOMException('aborted', 'AbortError');
    });
    await expect(getProjects({ signal: ctrl.signal })).rejects.toThrow();
  });
});

describe('getProject', () => {
  it('succes API : renvoie le projet de l API', async () => {
    const fetchFn = stubFetch(async () => okJson({ project: apiProject }));
    expect(await getProject('from-api')).toEqual(apiProject);
    expect(fetchFn.mock.calls[0][0]).toBe('/api/projects/from-api');
  });

  it('API injoignable : projet du snapshot', async () => {
    stubFetch(async () => {
      throw new Error('down');
    });
    expect((await getProject('al-amine')).slug).toBe('al-amine');
  });

  it('API 404 + slug inconnu : null', async () => {
    stubFetch(async () => ({ ok: false, status: 404, json: async () => ({ error: { code: 'NOT_FOUND' } }) }));
    expect(await getProject('inconnu')).toBeNull();
  });

  it('refuse une reponse API dont le slug differe de la demande', async () => {
    stubFetch(async () => okJson({ project: apiProject }));
    expect(await getProject('al-amine')).toMatchObject({ slug: 'al-amine' });
  });

  it('encode le slug dans l URL', async () => {
    const fetchFn = stubFetch(async () => ({ ok: false, status: 404, json: async () => ({}) }));
    await getProject('../etc');
    expect(fetchFn.mock.calls[0][0]).toBe('/api/projects/..%2Fetc');
  });
});

describe('liens externes : http(s) uniquement (API et snapshot)', () => {
  const evil = {
    ...apiProject,
    demo: { type: 'live', url: 'javascript:alert(1)' },
    repos: ['javascript:alert(1)', 'data:text/html,x', 'https://github.com/Mohamedademm/ok'],
  };

  it('getProjects : une demo/un depot javascript: ou data: venant de l API est ecarte', async () => {
    stubFetch(async () => okJson({ items: [evil] }));
    const [p] = await getProjects();
    expect(p.demo.url).toBeUndefined();
    expect(p.repos).toEqual(['https://github.com/Mohamedademm/ok']);
  });

  it('getProject : meme filtrage sur le detail', async () => {
    stubFetch(async () => okJson({ project: evil }));
    const p = await getProject('from-api');
    expect(p.demo.url).toBeUndefined();
    expect(p.repos).toEqual(['https://github.com/Mohamedademm/ok']);
  });

  it('le snapshot ne contient que des liens http(s) et reste inchange apres filtrage', async () => {
    stubFetch(async () => {
      throw new TypeError('offline');
    });
    const list = await getProjects();
    for (const p of list) {
      const raw = snapshot.find((s) => s.slug === p.slug);
      expect(p.repos ?? []).toEqual((raw.repos ?? []).map((u) => new URL(u).href));
      expect(p.demo?.url).toBe(raw.demo?.url ? new URL(raw.demo.url).href : undefined);
    }
  });
});
