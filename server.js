const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/quiz') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const { text, count } = JSON.parse(body);
        const prompt = `Quyidagi o'zbekcha matn asosida aynan ${count} ta mantiqiy test savoli tuz. Har bir savolning 4 ta varianti bo'lsin va faqat 1 tasi to'g'ri bo'lsin. Javobni FAQAT quyidagi JSON formatda qaytar (boshqa hech qanday matn yozma):
[{"qText":"Savol matni?","opts":["Variant 1","Variant 2","Variant 3","Variant 4"],"ans":"To'g'ri variant matni"}]

Matn: ${text}`;

        const apiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        const data = await apiRes.json();
        let raw = data.candidates[0].content.parts[0].text.replace(/```json|```/g, '').trim();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ questions: JSON.parse(raw) }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }
  if (req.method === 'GET' && req.url.split('?')[0] === '/merge.js') {
    fs.readFile(path.join(__dirname, 'merge.js'), (err, js) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(js);
    });
    return;
  }

  fs.readFile(path.join(__dirname, 'index.html'), (err, html) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
});

server.listen(process.env.PORT || 3000);
