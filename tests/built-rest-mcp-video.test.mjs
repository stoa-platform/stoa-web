import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = 'https://gostoa.dev';
const media = '/media/tutorials/rest-mcp-orders';
const readBuilt = path => readFile('dist' + path, 'utf8');
const readPage = path => readBuilt(path + 'index.html');
const languages = { en: '', fr: '/fr' };

for (const [lang, prefix] of Object.entries(languages)) {
  const watch = prefix + '/videos/rest-to-mcp-access-control/';
  const tutorial = prefix + '/tutorials/expose-rest-as-mcp/';
  const otherPrefix = lang === 'en' ? '/fr' : '';

  test(`the ${lang} watch page exposes its player and language metadata in the built HTML`, async () => {
    const html = await readPage(watch);
    const main = html.match(/<main\b[^>]*id="video-main"[^>]*>(.*?)<\/main>/s)?.[1];
    assert.ok(main);
    assert.ok(main.includes('<video') && main.indexOf('<video') < main.indexOf('<figcaption'));
    assert.match(main, /<video\b[^>]*\bcontrols\b[^>]*\bpreload="none"/);
    assert.doesNotMatch(main, /<video\b[^>]*\bautoplay\b/);
    assert.ok(main.includes(media + '.mp4'));

    const captions = Array.from(main.matchAll(/<track\b[^>]*>/g), match => match[0]);
    assert.equal(captions.length, 2);
    assert.ok(captions.find(track => track.includes(media + '.' + lang + '.vtt')).includes('default'));
    assert.ok(!captions.find(track => !track.includes(media + '.' + lang + '.vtt')).includes('default'));
    assert.ok(main.includes('href="' + tutorial + '"'));
    assert.ok(html.includes('rel="canonical" href="' + base + watch + '"'));
    assert.ok(html.includes('href="' + base + otherPrefix + '/videos/rest-to-mcp-access-control/"'));

    const objects = Array.from(
      html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs),
      match => JSON.parse(match[1]),
    );
    const video = objects.find(object => object['@type'] === 'VideoObject');
    assert.ok(video.name && video.description);
    assert.equal(video.inLanguage, lang);
    assert.equal(video.url, base + watch);
    assert.equal(video.contentUrl, base + media + '.mp4');
    assert.equal(video.thumbnailUrl, base + media + '.webp');
    assert.equal(video.uploadDate, '2026-11-22');
    assert.equal(video.duration, 'PT21S');
  });

  test(`the ${lang} tutorial keeps its player and links to the watch page`, async () => {
    const html = await readPage(tutorial);
    assert.ok(html.includes('href="' + watch + '"'));
    assert.ok(html.includes('data-tutorial-play'));
    const learnPath = lang === 'fr'
      ? '/cours/exposer-api-rest-en-mcp'
      : '/en/courses/expose-rest-api-as-mcp';
    const learnUrl = new URL(learnPath, 'https://learn.gostoa.dev').href;
    const links = Array.from(html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g), match => match[1]);
    assert.ok(links.includes(learnUrl));
  });
}

test('the video sitemap lists both watch pages, and the regular sitemap keeps both tutorials', async () => {
  const [video, pages] = await Promise.all([
    readBuilt('/sitemap-video.xml'),
    readBuilt('/sitemap-0.xml'),
  ]);
  assert.equal(Array.from(video.matchAll(/<video:video>/g)).length, 2);
  assert.equal(video.split('<video:content_loc>' + base + media + '.mp4</video:content_loc>').length - 1, 2);
  for (const prefix of Object.values(languages)) {
    const watch = '<loc>' + base + prefix + '/videos/rest-to-mcp-access-control/</loc>';
    const tutorial = '<loc>' + base + prefix + '/tutorials/expose-rest-as-mcp/</loc>';
    assert.ok(video.includes(watch));
    assert.ok(!video.includes(tutorial));
    assert.ok(pages.includes(watch) && pages.includes(tutorial));
  }
});
