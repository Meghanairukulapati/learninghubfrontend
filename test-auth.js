(async ()=>{
  const base = 'http://127.0.0.1:3000';
  const doReq = async (path, body) => {
    const res = await fetch(base+path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const text = await res.text();
    let parsed;
    try { parsed = JSON.parse(text); } catch(e) { parsed = text; }
    return { status: res.status, body: parsed };
  };

  console.log('Running signup for Test Student...');
  const signup = await doReq('/api/auth/signup', { name: 'Test Student', password: 'testpass', role: 'student' });
  console.log('SIGNUP:', signup.status, signup.body);

  console.log('\nRunning signin for Test Student...');
  const signin = await doReq('/api/auth/signin', { name: 'Test Student', password: 'testpass' });
  console.log('SIGNIN:', signin.status, signin.body);

  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
