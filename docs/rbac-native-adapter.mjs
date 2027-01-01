import pg from "pg";
export class PGlite {
  constructor() {
    this.client=new pg.Client({host:"127.0.0.1",port:Number(process.env.TEST_PG_PORT || 39998),user:"fixture_admin",database:"postgres",connectionTimeoutMillis:1000});
    this.ready=this.client.connect();
  }
  async exec(sql) { await this.ready; return this.client.query(sql); }
  async query(sql) { await this.ready; return this.client.query(sql); }
  async close() { await this.client.end(); }
}
