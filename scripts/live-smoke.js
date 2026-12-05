const assert = require('node:assert/strict');
const { createApp } = require('../src/app');

async function main() {
  const app = createApp({ dbPath: ':memory:', seed: true });
  try {
    await new Promise((resolve, reject) => {
      app.server.once('error', reject);
      app.server.listen(0, '127.0.0.1', resolve);
    });
    const baseUrl = `http://127.0.0.1:${app.server.address().port}`;
    const home = await fetch(`${baseUrl}/`);
    const homeHtml = await home.text();
    assert.equal(home.status, 200, 'homepage must load');
    assert.match(homeHtml, /UniUfq/, 'homepage must show the UniUfq brand');

    const aiStatus = await fetch(`${baseUrl}/api/ai/status`).then((response) => response.json());
    assert.equal(aiStatus.configured, true, 'GEMINI_API_KEY must be configured on server');

    const aiResponse = await fetch(`${baseUrl}/api/ai/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ field: 'informatika', target_country: 'Uzbekistan', question: 'Qisqa sinov javobi bering.' }),
      signal: AbortSignal.timeout(30000),
    });
    const result = await aiResponse.json();
    assert.equal(aiResponse.status, 200, 'AI endpoint must respond');
    assert.equal(result.ok, true, result.message || 'Gemini did not return an answer');
    assert.ok(result.advice?.length, 'Gemini answer must not be empty');
    assert.ok(result.grounded_universities?.length, 'recommendation must include catalog sources');

    console.log(JSON.stringify({
      homepage: home.status,
      brand: 'UniUfq',
      geminiConfigured: aiStatus.configured,
      geminiEndpoint: 'ok',
      answerReturned: true,
      catalogMatches: result.grounded_universities.length,
      model: result.model,
      database: 'temporary in-memory SQLite',
    }));
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    app.db.close();
  }
}

main().catch((error) => {
  console.error(`Live smoke test failed: ${error.message}`);
  process.exitCode = 1;
});
