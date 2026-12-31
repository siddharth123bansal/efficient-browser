import http from 'node:http';
export async function fixture(){
  const data=new Map();
  const html=`<!doctype html><html><head><title>Demo Shop</title></head><body>
  <h1>Inventory</h1><form id="add"><label>Item <input name="name" required></label><label>Quantity <input name="quantity" type="number" required></label>
  <label for="category">Category</label><select id="category" name="category"><option value="Hardware">Hardware</option><option value="Other">Other</option></select>
  <button>Add item</button></form><table aria-label="Stock"><thead><tr><th>Name</th><th>Quantity</th></tr></thead><tbody id="rows"></tbody></table>
  <div role="status" id="status"></div><button id="confirm">Confirm demo</button><input type="file" aria-label="Import file"><iframe src="/frame" title="Frame"></iframe>
  <script>document.querySelector('#add').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);const r=await fetch('/api/items',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(f))});const d=await r.json();const row=document.createElement('tr');for(const value of [d.name,String(d.quantity)]){const td=document.createElement('td');td.textContent=value;row.append(td)}document.getElementById('rows').append(row);document.getElementById('status').textContent='Saved';});document.querySelector('#confirm').onclick=()=>{if(confirm('Confirm test?'))document.getElementById('status').textContent='Confirmed'}</script>
  </body></html>`;
  const server=http.createServer(async(req,res)=>{
    const reply=(status,body,type='application/json')=>{res.writeHead(status,{'Content-Type':type});res.end(type==='application/json'?JSON.stringify(body):body)};
    if(req.url==='/'){reply(200,html,'text/html');return;}
    if(req.url==='/frame'){reply(200,'<!doctype html><h2>Embedded sample</h2>','text/html');return;}
    if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
    if(req.url==='/api/items'&&req.method==='POST'){let raw='';for await(const chunk of req)raw+=chunk;const item=JSON.parse(raw);item.quantity=Number(item.quantity);data.set(item.name,item);reply(201,item);return;}
    if(req.url==='/api/items'){reply(200,{items:[...data.values()]});return;}
    if(req.url==='/api/health'){reply(200,{ok:true});return;}
    if(req.url==='/api/huge'){reply(200,{text:'x'.repeat(10000)});return;}
    if(req.url==='/api/graphql'){reply(200,{errors:[{message:'fictional test'}]});return;}
    if(req.url==='/auth'){res.writeHead(302,{'Set-Cookie':'demo-test=1; HttpOnly; SameSite=Strict; Path=/','Location':'/account'});res.end();return;}
    if(req.url==='/login'){reply(200,`<form method="POST"><label>Email <input name="email"></label><label>Password <input type="password" name="password"></label><button>Sign in</button></form>`,'text/html');return;}
    if(req.url==='/account'){if(req.headers.cookie?.includes('demo-test=1'))reply(200,'<h1>Account</h1>','text/html');else reply(401,'<h1>Sign in required</h1>','text/html');return;}
    reply(404,{error:'not found'});
  });
  await new Promise((resolve,reject)=>{server.listen(0,'127.0.0.1',resolve);server.once('error',reject)});
  const baseUrl='http://127.0.0.1:'+server.address().port;
  return {baseUrl,close:()=>new Promise(resolve=>server.close(resolve))};
}
export const addSteps=[
  {action:'navigate',url:'/'},
  {action:'status',expected:200},
  {action:'fill',selector:{label:'Item'},value:'Steel bracket'},
  {action:'fill',selector:{label:'Quantity'},value:'5'},
  {action:'select',selector:{label:'Category'},value:'Hardware'},
  {action:'response',url:'/api/items',method:'POST',expected:201,trigger:{action:'click',selector:{role:'button',name:'Add item'}}},
  {action:'text',selector:{role:'status'},value:'Saved'},
  {action:'visible',selector:{role:'cell',name:'Steel bracket'}},
  {action:'visible',selector:{role:'cell',name:'5'}},
  {action:'count',selector:{css:'#rows tr'},expected:1}
];
