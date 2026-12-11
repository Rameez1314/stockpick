import { openDatabase } from './database/db.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
const db = openDatabase();

createApp(db).listen(port, () => {
  console.log(`StockPick API running at http://localhost:${port}`);
});
