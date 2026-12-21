// Finds decisions already made about the affected items:
//  1. Jira comments that start with "Decision:" on an affected risk or requirement
//  2. Confluence pages labelled "decision" that mention one of the item keys
//
//   client.getComments(key)        -> Jira comments JSON ({ comments: [...] })
//   client.searchConfluence(cql)   -> Confluence search JSON ({ results: [...] }) or null if unavailable

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = (node.content || []).map(adfToText).join(node.type === 'paragraph' ? '' : ' ');
  return node.type === 'paragraph' ? `${inner}\n` : inner;
}

const DECISION_RE = /^\s*decision\s*:/i;

// Confluence search returns page addresses relative to `_links.base` (https://site/wiki).
export function confluencePageUrl(path, base) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const relative = path.replace(/^\/wiki(?=\/)/, '');
  return `${(base || '/wiki').replace(/\/$/, '')}${relative}`;
}

export async function findPriorDecisions(client, keys, { maxPerKey = 5 } = {}) {
  const decisions = [];
  const uniqueKeys = [...new Set(keys.filter(Boolean))];

  for (const key of uniqueKeys) {
    let data;
    try {
      data = await client.getComments(key);
    } catch {
      continue;
    }
    const comments = (data?.comments || [])
      .map((c) => ({
        text: adfToText(c.body).trim(),
        author: c.author?.displayName || 'Unknown',
        created: c.created,
      }))
      .filter((c) => DECISION_RE.test(c.text))
      .slice(-maxPerKey);
    for (const c of comments) {
      decisions.push({
        source: 'jira-comment',
        about: key,
        text: c.text.replace(DECISION_RE, '').trim(),
        by: c.author,
        date: c.created ? c.created.slice(0, 10) : null,
      });
    }
  }

  let confluenceAvailable = true;
  if (uniqueKeys.length) {
    const keyTerms = uniqueKeys.slice(0, 20).map((k) => `text ~ "${k}"`).join(' OR ');
    const cql = `type = page AND label = "decision" AND (${keyTerms}) ORDER BY lastmodified DESC`;
    let result = null;
    try {
      result = await client.searchConfluence(cql);
    } catch {
      result = null;
    }
    if (result === null) {
      confluenceAvailable = false;
    } else {
      for (const r of result.results || []) {
        const title = r.title || r.content?.title || 'Untitled page';
        const excerpt = (r.excerpt || '').replace(/@@@(end)?hl@@@/g, '').trim();
        const mentioned = uniqueKeys.filter((k) => `${title} ${excerpt}`.includes(k));
        decisions.push({
          source: 'confluence-page',
          about: mentioned.length ? mentioned.join(', ') : 'affected items',
          text: title,
          excerpt,
          url: confluencePageUrl(r.url || r.content?._links?.webui, result._links?.base),
          date: r.lastModified ? String(r.lastModified).slice(0, 10) : null,
        });
      }
    }
  }

  return { decisions, confluenceAvailable };
}
