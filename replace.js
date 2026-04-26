const fs = require('fs');
const files = [
  'src/App.tsx',
  'src/components/FinanceView.tsx',
  'src/components/Settings.tsx',
  'src/components/CalendarView.tsx',
  'src/components/GoalsView.tsx',
  'src/components/DayModal.tsx'
];

files.forEach(file => {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf8');
    content = content.replace(/duration-700/g, 'duration-300');
    content = content.replace(/duration-500/g, 'duration-200');
    fs.writeFileSync(file, content, 'utf8');
    console.log(`Updated ${file}`);
  }
});
