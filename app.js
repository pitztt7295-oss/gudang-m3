// app.js (versi hardened + logging)
const express = require("express");
const fs = require("fs");
const path = require("path");
const app = express();
const PORT = 3000;

app.use(express.json());

// ---------------- data file ----------------
const DATA_FILE = path.join(__dirname, "users.json");

// pastikan file ada dan valid JSON array
function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]", "utf-8");
    console.log("=> users.json dibuat baru.");
    return;
  }
  // cek valid JSON array
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("bukan array");
    }
  } catch (err) {
    console.warn("users.json rusak / tidak valid. Membuat ulang backup dan reset ke [].");
    try {
      fs.copyFileSync(DATA_FILE, DATA_FILE + ".bak");
      console.log("=> Backup users.json disimpan sebagai users.json.bak");
    } catch (e) {
      console.warn("=> Gagal buat backup:", e.message);
    }
    fs.writeFileSync(DATA_FILE, "[]", "utf-8");
  }
}
ensureDataFile();

function readData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Gagal readData:", err.message);
    return [];
  }
}
function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (err) {
    console.error("Gagal saveData:", err.message);
    return false;
  }
}

// ---------------- API ----------------

// daftar
app.post("/api/register", (req, res) => {
  try {
    let { username, password } = req.body || {};
    username = (username || "").toString().trim().toLowerCase();
    password = (password || "").toString();

    if (!username || !password) return res.json({ success: false, msg: "Isi semua kolom!" });

    const users = readData();
    if (users.find(u => u.username === username))
      return res.json({ success: false, msg: "Username sudah digunakan!" });

    users.push({ username, password, stok: [] });
    if (!saveData(users)) return res.json({ success: false, msg: "Gagal menyimpan data server." });

    console.log(`=> Akun baru terdaftar: ${username}`);
    return res.json({ success: true, msg: "Akun berhasil dibuat!" });
  } catch (err) {
    console.error("ERR /api/register:", err);
    return res.json({ success: false, msg: "Server error saat register." });
  }
});

// login
app.post("/api/login", (req, res) => {
  try {
    let { username, password } = req.body || {};
    username = (username || "").toString().trim().toLowerCase();
    password = (password || "").toString();

    if (!username || !password) return res.json({ success: false, msg: "Isi semua kolom!" });

    const users = readData();
    const user = users.find(u => u.username === username && u.password === password);
    if (!user) return res.json({ success: false, msg: "Username atau password salah!" });

    console.log(`=> Login sukses: ${username}`);
    return res.json({ success: true, msg: "Login berhasil!" });
  } catch (err) {
    console.error("ERR /api/login:", err);
    return res.json({ success: false, msg: "Server error saat login." });
  }
});

// ambil stok per user
app.get("/api/stok/:username", (req, res) => {
  try {
    const username = (req.params.username || "").toString().trim().toLowerCase();
    if (!username) return res.json([]);
    const users = readData();
    const user = users.find(u => u.username === username);
    return res.json(user && Array.isArray(user.stok) ? user.stok : []);
  } catch (err) {
    console.error("ERR /api/stok GET:", err);
    return res.json([]);
  }
});

// simpan stok per user
app.post("/api/stok/:username", (req, res) => {
  try {
    const username = (req.params.username || "").toString().trim().toLowerCase();
    const { stok } = req.body || {};
    if (!username) return res.json({ success: false, msg: "Username kosong." });
    if (!Array.isArray(stok)) return res.json({ success: false, msg: "Format stok tidak valid." });

    const users = readData();
    const user = users.find(u => u.username === username);
    if (!user) return res.json({ success: false, msg: "User tidak ditemukan!" });

    user.stok = stok;
    if (!saveData(users)) return res.json({ success: false, msg: "Gagal menyimpan stok ke server." });
    console.log(`=> Stok disimpan untuk ${username} (${stok.length} item)`);
    return res.json({ success: true });
  } catch (err) {
    console.error("ERR /api/stok POST:", err);
    return res.json({ success: false, msg: "Server error saat menyimpan stok." });
  }
});

// ---------------- Halaman tunggal (frontend sederhana) ----------------
app.get("/", (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Stok App</title>
<style>
body{font-family:Arial,Helvetica,sans-serif;background:linear-gradient(135deg,#bbdefb,#e3f2fd);margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center}
.container{background:#fff;padding:20px;border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,0.15);width:95%;max-width:900px}
input,button{padding:8px;margin:6px 0;border-radius:6px;border:1px solid #bbb}
button{background:#1976d2;color:#fff;border:none;cursor:pointer}
button.danger{background:#e53935}
table{width:100%;border-collapse:collapse;margin-top:8px}
th,td{border:1px solid #ddd;padding:8px;text-align:center}
th{background:#1565c0;color:#fff}
</style>
</head><body><div class="container">
<div id="loginForm"><h2>Login</h2>
<input id="loginUser" placeholder="username"><br>
<input id="loginPass" type="password" placeholder="password"><br>
<button onclick="login()">Login</button>
<p>Belum punya akun? <a href="#" onclick="showRegister()">Daftar</a></p></div>

<div id="registerForm" style="display:none"><h2>Daftar</h2>
<input id="regUser" placeholder="username"><br>
<input id="regPass" type="password" placeholder="password"><br>
<button onclick="register()">Daftar</button>
<p>Sudah punya akun? <a href="#" onclick="showLogin()">Login</a></p></div>

<div id="stokPage" style="display:none"><h2>Stok Barang</h2>
<table><thead><tr><th>No</th><th>Nama</th><th>Stok Awal</th><th>Masuk</th><th>Keluar</th><th>Now</th><th>Aksi</th></tr></thead>
<tbody id="tbody"></tbody></table>
<button onclick="addRow()">Tambah</button>
<button onclick="saveStock()">Simpan</button>
<button class="danger" onclick="logout()">Logout</button>
</div>
</div>

<script>
let username = '';
let data = [];

function showRegister(){ document.getElementById('loginForm').style.display='none'; document.getElementById('registerForm').style.display='block'; }
function showLogin(){ document.getElementById('registerForm').style.display='none'; document.getElementById('loginForm').style.display='block'; }

async function register(){
  const u=document.getElementById('regUser').value.trim().toLowerCase();
  const p=document.getElementById('regPass').value;
  if(!u||!p){ alert('Isi username & password'); return; }
  const res=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:u,password:p})});
  const j=await res.json(); alert(j.msg); if(j.success) showLogin();
}

async function login(){
  const u=document.getElementById('loginUser').value.trim().toLowerCase();
  const p=document.getElementById('loginPass').value;
  if(!u||!p){ alert('Isi username & password'); return; }
  const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:u,password:p})});
  const j=await res.json();
  if(!j.success){ alert(j.msg); return; }
  username=u; await loadStock(); 
}

async function loadStock(){
  try{
    const res=await fetch('/api/stok/' + encodeURIComponent(username));
    const arr=await res.json();
    data = Array.isArray(arr) ? arr : [];
    document.getElementById('loginForm').style.display='none';
    document.getElementById('registerForm').style.display='none';
    document.getElementById('stokPage').style.display='block';
    render();
  }catch(e){ console.error('loadStock error', e); alert('Gagal load stok: ' + e.message); }
}

function render(){
  const tbody=document.getElementById('tbody'); tbody.innerHTML='';
  data.forEach((it,i)=>{
    const now = (Number(it.stokAwal||0) + Number(it.masuk||0) - Number(it.keluar||0));
    tbody.insertAdjacentHTML('beforeend',\`
      <tr>
        <td>\${i+1}</td>
        <td><input value="\${(it.nama||'').replace(/"/g,'&quot;')}"></td>
        <td><input type="number" value="\${Number(it.stokAwal||0)}"></td>
        <td><input type="number" value="\${Number(it.masuk||0)}"></td>
        <td><input type="number" value="\${Number(it.keluar||0)}"></td>
        <td>\${now}</td>
        <td><button onclick="removeRow(\${i})">Hapus</button></td>
      </tr>\`);
  });
}

function addRow(){ data.push({nama:'', stokAwal:0, masuk:0, keluar:0}); render(); }

function removeRow(i){ if(!confirm('Hapus?')) return; data.splice(i,1); render(); }

async function saveStock(){
  // ambil value ter-update dari tabel
  const rows = document.querySelectorAll('#tbody tr');
  data = Array.from(rows).map(tr=>{
    return {
      nama: tr.children[1].children[0].value,
      stokAwal: parseInt(tr.children[2].children[0].value)||0,
      masuk: parseInt(tr.children[3].children[0].value)||0,
      keluar: parseInt(tr.children[4].children[0].value)||0
    };
  });
  try{
    const res = await fetch('/api/stok/' + encodeURIComponent(username), {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({stok: data})
    });
    const j = await res.json();
    if (j.success) { alert('Disimpan'); render(); }
    else { alert('Gagal: ' + (j.msg || 'unknown')); }
  } catch(e) { console.error('saveStock error', e); alert('Gagal simpan: ' + e.message); }
}

function logout(){ username=''; data=[]; document.getElementById('stokPage').style.display='none'; document.getElementById('loginForm').style.display='block'; }
</script>
</body></html>`);
});

// start server
app.listen(PORT, () => {
  console.log(`✅ Server jalan di http://localhost:${PORT}`);
  console.log("=> Pastikan buka browser ke http://localhost:" + PORT);
});
