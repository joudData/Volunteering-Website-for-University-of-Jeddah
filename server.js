const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const opportunitiesFile = path.join(__dirname, 'data', 'opportunities.json');
const registrationsFile = path.join(__dirname, 'data', 'registrations.json');

// Middleware: read JSON requests and log API calls.
app.use(express.json({ limit: '20kb' }));
app.use('/api', (req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

function readData(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function saveData(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

// GET: return all opportunities (optional search/category filters).
app.get('/api/opportunities', (req, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  let opportunities = readData(opportunitiesFile);
  if (search) {
    opportunities = opportunities.filter(o =>
      (o.title + ' ' + o.description + ' ' + o.location).toLowerCase().includes(search));
  }
  if (category) opportunities = opportunities.filter(o => o.category === category);
  res.status(200).json(opportunities);
});

// GET: return the details of one opportunity.
app.get('/api/opportunities/:id', (req, res) => {
  const id = Number(req.params.id);
  const opportunity = readData(opportunitiesFile).find(o => o.id === id);
  if (!opportunity) return res.status(404).json({ message: 'الفرصة غير موجودة.' });
  res.status(200).json(opportunity);
});

// POST: validate and store a volunteer registration.
app.post('/api/registrations', (req, res) => {
  const { name, email, opportunityId } = req.body || {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const id = typeof opportunityId === 'number' ? opportunityId : NaN;

  if (cleanName.length < 2 || cleanName.length > 100) {
    return res.status(400).json({ message: 'الاسم يجب أن يكون من 2 إلى 100 حرف.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
    return res.status(400).json({ message: 'يرجى إدخال بريد إلكتروني صحيح.' });
  }
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'يرجى اختيار فرصة صحيحة.' });
  }

  const opportunities = readData(opportunitiesFile);
  const opportunity = opportunities.find(o => o.id === id);
  if (!opportunity) return res.status(400).json({ message: 'الفرصة غير موجودة.' });
  if (opportunity.availableSeats <= 0) {
    return res.status(400).json({ message: 'لا توجد مقاعد متاحة في هذه الفرصة.' });
  }

  const registrations = readData(registrationsFile);
  if (registrations.some(r => r.opportunityId === id && r.email === cleanEmail)) {
    return res.status(400).json({ message: 'هذا البريد مسجل مسبقًا في هذه الفرصة.' });
  }

  const registration = {
    id: registrations.length ? Math.max(...registrations.map(r => r.id)) + 1 : 1,
    name: cleanName,
    email: cleanEmail,
    opportunityId: id,
    registeredAt: new Date().toISOString()
  };
  registrations.push(registration);
  opportunity.availableSeats -= 1;
  saveData(registrationsFile, registrations);
  saveData(opportunitiesFile, opportunities);
  res.status(201).json({ message: 'تم التسجيل بنجاح!', registration });
});

// Make the existing frontend accessible at http://localhost:3000.
const frontend = path.join(__dirname, '..');
app.get('/', (req, res) => res.sendFile(path.join(frontend, 'index.html')));
for (const file of ['index.html', 'opportunities.html', 'opportunity-details.html', 'registration.html', 'style.css', 'script.js', 'university-of-jeddah-logo.png']) {
  app.get('/' + file, (req, res) => res.sendFile(path.join(frontend, file)));
}
app.use('/images', express.static(path.join(frontend, 'images')));

// Handle invalid JSON and other errors without leaking server details.
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'بيانات JSON غير صالحة.' });
  }
  console.error(err);
  res.status(500).json({ message: 'حدث خطأ في الخادم.' });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
