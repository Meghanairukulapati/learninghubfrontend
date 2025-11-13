const api = (path, opts) => fetch(path, opts).then(r => r.ok ? r.json() : r.text().then(t => Promise.reject(t)));

// Simple SPA navigation
const show = id => {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
};

document.getElementById('homeBtn').onclick = () => show('home');
document.getElementById('coursesBtn').onclick = () => { show('courses'); loadCourses(); };
document.getElementById('dashboardBtn').onclick = () => { ensureSignedIn(); show('dashboard'); };
document.getElementById('instructorBtn').onclick = () => show('instructor');
document.getElementById('signinBtn').onclick = () => show('signin');
document.getElementById('signupBtn').onclick = () => show('signup');
document.getElementById('signoutBtn').onclick = () => doSignOut();

function setCurrentUserDisplay(user){
  const el = document.getElementById('currentUser');
  if (!user) { el.textContent=''; document.getElementById('signoutBtn').classList.add('hidden'); document.getElementById('signinBtn').classList.remove('hidden'); document.getElementById('signupBtn').classList.remove('hidden'); return; }
  el.textContent = `Hi, ${user.name}`;
  document.getElementById('signoutBtn').classList.remove('hidden');
  document.getElementById('signinBtn').classList.add('hidden');
  document.getElementById('signupBtn').classList.add('hidden');
}

function currentUser(){
  try{ return JSON.parse(localStorage.getItem('lp_user')); }catch(e){ return null; }
}

function ensureSignedIn(){
  const u = currentUser();
  if (!u) { alert('Please sign in first'); show('signin'); throw new Error('not signed in'); }
  return u;
}

function doSignOut(){ localStorage.removeItem('lp_user'); setCurrentUserDisplay(null); show('home'); }

// Load courses list
async function loadCourses(){
  const container = document.getElementById('courseList');
  container.innerHTML = 'Loading...';
  try{
    const courses = await api('/api/courses');
    container.innerHTML = '';
    courses.forEach(c => {
      const div = document.createElement('div'); div.className='card';
      const img = c.image ? `<img src="${c.image}" alt="${c.title}" class="course-img"/>` : '';
      div.innerHTML = `<div class="card-left">${img}<div><h3>${c.title}</h3><p>${c.description}</p></div></div><div><button data-id="${c.id}">View</button></div>`;
      div.querySelector('button').onclick = () => showCourse(c.id);
      container.appendChild(div);
    });
  }catch(e){ container.innerHTML = 'Error loading courses'; }
}

async function showCourse(id){
  show('courseDetail');
  const titleEl = document.getElementById('courseTitle');
  const desc = document.getElementById('courseDesc');
  const quizArea = document.getElementById('quizArea');
  quizArea.innerHTML = '';
  try{
    const course = await api('/api/courses/'+id);
    titleEl.textContent = course.title;
    desc.textContent = course.description;
    document.getElementById('startQuizBtn').onclick = () => startQuiz(id);
  }catch(e){ titleEl.textContent='Not found'; desc.textContent=''; }
}

async function startQuiz(courseId){
  const quizArea = document.getElementById('quizArea');
  quizArea.classList.remove('hidden');
  quizArea.innerHTML = 'Loading quiz...';
  try{
    const quiz = await api('/api/courses/'+courseId+'/quiz');
    quizArea.innerHTML = '';
    quiz.forEach((q, idx) => {
      const div = document.createElement('div'); div.className='q';
      div.innerHTML = `<strong>Q${idx+1}</strong><p>${q.q}</p>`;
      q.choices.forEach((ch, cidx) => {
        const id = `q${idx}_c${cidx}`;
        const radio = `<label><input type="radio" name="q${idx}" value="${cidx}"> ${ch}</label><br>`;
        div.innerHTML += radio;
      });
      quizArea.appendChild(div);
    });
    const submitBtn = document.createElement('button'); submitBtn.textContent='Submit Quiz'; submitBtn.className='primary';
    submitBtn.onclick = async () => {
      // simple scoring
      let score=0;
      quiz.forEach((q, idx) => {
        const sel = document.querySelector(`input[name='q${idx}']:checked`);
        if (sel && parseInt(sel.value,10) === q.answer) score += Math.round(100/quiz.length);
      });
      const userId = (currentUser() && currentUser().id) || (document.getElementById('userIdInput') ? document.getElementById('userIdInput').value : 'u1');
      const res = await fetch('/api/progress/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId,courseId,score})});
      const data = await res.json();
      alert('Score: '+score+'%');
    };
    quizArea.appendChild(submitBtn);
  }catch(e){ quizArea.innerHTML = 'Quiz unavailable'; }
}

// Dashboard
document.getElementById('loadProgressBtn').onclick = async () => {
  const userId = (currentUser() && currentUser().id) || document.getElementById('userIdInput').value;
  const area = document.getElementById('progressArea');
  area.innerHTML = 'Loading...';
  try{
    const p = await api('/api/progress/'+userId);
    area.innerHTML = '';
    const keys = Object.keys(p);
    if (!keys.length) area.innerHTML = '<p>No progress yet.</p>';
    keys.forEach(k => {
      const item = document.createElement('div'); item.className='item';
      item.innerHTML = `<strong>${k}</strong>: Score ${p[k].score} - Completed: ${p[k].completed} <button data-course="${k}" data-user="${userId}">Get Certificate</button>`;
      item.querySelector('button').onclick = () => {
        const url = `/api/certificate/${userId}/${k}`;
        window.open(url, '_blank');
      };
      area.appendChild(item);
    });
  }catch(e){ area.innerHTML = 'Error loading progress'; }
};

// Instructor upload
document.getElementById('uploadBtn').onclick = async () => {
  const courseId = document.getElementById('instrCourseId').value;
  const fileInput = document.getElementById('instrFile');
  if (!fileInput.files.length) { alert('Choose a file'); return; }
  const fd = new FormData();
  fd.append('file', fileInput.files[0]);
  fd.append('courseId', courseId);
  const res = await fetch('/api/instructor/upload', { method: 'POST', body: fd });
  const data = await res.json();
  document.getElementById('uploadResult').textContent = data.ok ? 'Uploaded: '+data.file : 'Upload failed';
};

// Sign up / Sign in flows
document.getElementById('sendOtpBtn').onclick = async () => {
  const phone = document.getElementById('signupPhone').value.trim();
  if (!phone) { document.getElementById('signupResult').textContent = 'Enter phone first'; return; }
  try{
    const res = await fetch('/api/auth/send-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone})});
    const data = await res.json();
    if (data.ok){
      // For demo the API returns OTP. Show a friendly message.
      document.getElementById('signupResult').textContent = 'OTP sent (demo): ' + (data.otp || '');
    } else document.getElementById('signupResult').textContent = JSON.stringify(data);
  }catch(e){ document.getElementById('signupResult').textContent = e; }
};

document.getElementById('doSignup').onclick = async () => {
  const name = document.getElementById('signupName').value.trim();
  const password = document.getElementById('signupPassword').value;
  const role = document.getElementById('signupRole').value;
  const phone = document.getElementById('signupPhone').value.trim();
  const otp = document.getElementById('signupOtp').value.trim();
  if (!name || !password) { document.getElementById('signupResult').textContent = 'Name and password required'; return; }
  if (phone){
    if (!otp){ document.getElementById('signupResult').textContent = 'Please enter OTP sent to phone'; return; }
    // verify OTP first
    try{
      const vr = await fetch('/api/auth/verify-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone,otp})});
      const vdata = await vr.json();
      if (!vdata.ok){ document.getElementById('signupResult').textContent = JSON.stringify(vdata); return; }
    }catch(e){ document.getElementById('signupResult').textContent = e; return; }
  }
  try{
    const res = await fetch('/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,role,password,phone})});
    const data = await res.json();
    if (data.ok){
      localStorage.setItem('lp_user', JSON.stringify(data.user));
      setCurrentUserDisplay(data.user);
      document.getElementById('signupResult').textContent = 'Registered and signed in';
      show('home');
    } else document.getElementById('signupResult').textContent = JSON.stringify(data);
  }catch(e){ document.getElementById('signupResult').textContent = e; }
};

document.getElementById('doSignin').onclick = async () => {
  const name = document.getElementById('signinName').value.trim();
  const password = document.getElementById('signinPassword').value;
  if (!name || !password) { document.getElementById('signinResult').textContent = 'Name and password required'; return; }
  try{
    const res = await fetch('/api/auth/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,password})});
    const data = await res.json();
    if (data.ok){
      localStorage.setItem('lp_user', JSON.stringify(data.user));
      setCurrentUserDisplay(data.user);
      document.getElementById('signinResult').textContent = 'Signed in';
      show('home');
    } else document.getElementById('signinResult').textContent = JSON.stringify(data);
  }catch(e){ document.getElementById('signinResult').textContent = e; }
};

// initialize user display on load
setCurrentUserDisplay(currentUser());

// Start on home
show('home');
