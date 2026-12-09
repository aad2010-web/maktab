const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(__dirname));

async function generateWithGroq(prompt, apiKey) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: 'Siz maktab o\'quvchilari uchun test tuzuvchi yordamchisiz. Faqat toza JSON formatida javob bering, markdown yoki qo\'shimcha matn yozmang.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.7,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq xatosi (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Groq bo\'sh javob qaytardi');
  return JSON.parse(text);
}

async function generateWithGemini(prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini xatosi (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini bo\'sh javob qaytardi');
  return JSON.parse(text);
}

app.post('/api/quiz', async (req, res) => {
  try {
    const { subject = 'Matematika', grade = '7-sinf', topic = '', count = 5 } = req.body || {};
    const safeCount = Math.min(Math.max(parseInt(count, 10) || 5, 1), 20);

    const prompt = `O'zbek tilida ${grade} o'quvchilari uchun "${subject}" fanidan${topic ? ` "${topic}" mavzusida` : ''} ${safeCount} ta test savolini tuzing.
Javobni faqat quyidagi JSON tuzilmasida qaytaring:
{
  "questions": [
    {
      "question": "Savol matni",
      "options": ["A variant", "B variant", "C variant", "D variant"],
      "answer": 0,
      "explanation": "Qisqa tushuntirish"
    }
  ]
}
"answer" maydoni to'g'ri javobning 0 dan 3 gacha bo'lgan indeksi bo'lsin.`;

    const groqKey = process.env.GROQ_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    let result = null;
    let provider = '';
    let lastError = null;

    if (groqKey) {
      try {
        result = await generateWithGroq(prompt, groqKey);
        provider = 'groq';
      } catch (err) {
        console.error('Groq ishlamadi, Gemini ga o\'tilmoqda:', err.message);
        lastError = err;
      }
    }

    if (!result && geminiKey) {
      try {
        result = await generateWithGemini(prompt, geminiKey);
        provider = 'gemini';
      } catch (err) {
        console.error('Gemini ham ishlamadi:', err.message);
        lastError = err;
      }
    }

    if (!result) {
      return res.status(500).json({
        error: 'AI xizmati ishlamadi. Render Environment bo\'limida GROQ_API_KEY yoki GEMINI_API_KEY to\'g\'ri kiritilganini tekshiring.',
        details: lastError ? lastError.message : 'API kalitlar topilmadi'
      });
    }

    res.json({ ...result, provider });
  } catch (error) {
    console.error('Server xatosi:', error);
    res.status(500).json({ error: 'Serverda ichki xatolik yuz berdi' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server http://localhost:${PORT} portida ishga tushdi`);
});
