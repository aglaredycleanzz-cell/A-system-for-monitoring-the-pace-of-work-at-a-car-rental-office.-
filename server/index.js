import pg from 'pg'; import {createApp} from './app.js';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});const server=createApp(pool).listen(Number(process.env.API_PORT||3001),()=>console.log('API listening'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(async()=>{await pool.end();process.exit(0);}));
