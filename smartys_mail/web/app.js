let konto=null, ordner='INBOX', mail=null, signaturCache=null;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function hole(u){const r=await fetch(u);return r.json()}

/* Kurze Rueckmeldung unten einblenden — fuer Faelle, in denen kein eigenes
   Statusfeld in der Naehe ist (z. B. Umbenennen in der Kontenleiste). */
function zeigeHinweis(text){
  let box=document.querySelector('.hinweis-toast');
  if(!box){box=document.createElement('div');box.className='hinweis-toast';document.body.appendChild(box)}
  box.textContent=text;
  clearTimeout(zeigeHinweis._t);
  zeigeHinweis._t=setTimeout(()=>{box.remove()},4200);
}
/* ------------------------------------------------------------- Pruefstand */
/* Der Abschnitt "Rechtschreibpruefung" in den Einstellungen. Er sagt, was
   gerade geprueft werden kann — ein Werkzeughinweis ist Nutzern lieber als ein
   Feld, das stillschweigend nichts meldet. */
function pruefBlock(){
  const rs=window._rsStand||{};
  const art=window._pruefArt||'buch';
  const wollen=(window._pruefSprachen||'de,en').split(',');
  const sprachen=(rs.vorhandene_sprachen||[]).map(s=>
    '<label class="feld-kaesten-item">'+
      '<input type="checkbox" class="vPruefSprache" value="'+esc(s.kuerzel)+'" '+
      (wollen.indexOf(s.kuerzel)>=0?'checked':'')+'> '+esc(s.name)+'</label>').join('');
  const stand=rs.bereit
    ? t('Werkzeug: ')+esc(rs.werkzeug)+t(' · Wörterbücher: ')+
      ((rs.sprachen||[]).map(s=>esc(s.name)).join(', ')||t('keine'))+
      (rs.gelernt? ' · '+rs.gelernt+t(' gelernte Wörter'):'')
    : esc(rs.hinweis||t('Kein Prüfwerkzeug gefunden.'));
  return '    <h3 class="blockkopf">'+t('Rechtschreibprüfung')+
      ' <span class="weg-badge '+(rs.bereit?'weg-drinnen':'weg-neutral')+'">'+
      (rs.bereit?t('auf diesem Rechner'):t('kein Werkzeug'))+'</span></h3>\n'+
    feldLabel('vPruefung','Prüfen mit')+
    '    <select id="vPruefung">\n'+
    '      <option value="buch"'+(art==='buch'?' selected':'')+'>'+t('Wörterbuch (offline)')+'</option>\n'+
    '      <option value="beide"'+(art==='beide'?' selected':'')+'>'+t('Wörterbuch + LanguageTool')+'</option>\n'+
    '      <option value="lt"'+(art==='lt'?' selected':'')+'>'+t('nur LanguageTool')+'</option>\n'+
    '      <option value="aus"'+(art==='aus'?' selected':'')+'>'+t('keine Prüfung')+'</option>\n'+
    '    </select>\n'+
    (sprachen?feldGruppe('Wörterbücher'):'')+
    '    <div class="feld-kaesten">'+(sprachen||
      '<span class="feld-warn">'+t('Kein Wörterbuch installiert.')+'</span>')+'</div>\n'+
    feldLabel('vLtUrl','LanguageTool-Adresse')+
    '    <input id="vLtUrl" placeholder="'+t('leer = öffentlicher Dienst')+'" '+
      'value="'+esc(window._ltUrl||'')+'">\n'+
    '    <div class="feld-status'+(rs.bereit?' drinnen':' draussen')+'">'+stand+'</div>\n'+
    '    <details class="klappst"><summary>'+t('Wie wird geprüft?')+'</summary>\n'+
    '      <p>'+t('Ein Wort wird nur gemeldet, wenn es in allen angehakten Sprachen unbekannt ist — eine deutsche Mail mit englischen Kundennamen bleibt deshalb ruhig.')+'</p>\n'+
    '      <p>'+t('Die Adresse leer zu lassen (die Vorgabe) fragt den kostenlosen öffentlichen Dienst; dabei verlässt der Text der Mail den Rechner. Eine eigene Adresse hält alles im Haus, LanguageTool läuft als kleines Programm auf dem Rechner.')+'</p>\n'+
    '    </details>\n';
}

/* Der Abschnitt "KI" in den Einstellungen. Der Schluessel ist schreibend: was
   gespeichert ist, wird nur maskiert gezeigt und kommt niemals in die
   Oberflaeche zurueck. */
/* Ob eine Adresse den Text das Haus verlaesst oder nicht, entscheidet die
   ADRESSE — nicht der Dienst. Ein LibreTranslate auf 127.0.0.1 bleibt genauso
   im Haus wie ein ollama, und ein ollama auf einem fremden Rechner geht raus.
   Die beiden Einstellungsblocks reden deshalb mit derselben Zeile. */
function bleibtImHaus(adresse){
  const a = String(adresse||'').trim().toLowerCase();
  if(!a) return false;
  const host = (a.split('://')[1]||a).split('/')[0].split('?')[0].split(':')[0];
  if(host==='localhost'||host==='::1'||host.startsWith('127.')) return true;
  if(host.startsWith('192.168.')||host.startsWith('10.')) return true;
  return /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host);
}
/* Ein Modell, das auf ":cloud" oder "-cloud" endet, rechnet bei ollama auswaerts. */
function modellWolke(name){
  const n = String(name||'');
  return n.endsWith(':cloud') || n.endsWith('-cloud');
}
/* Das Abzeichen an der Überschrift sagt in zwei Worten, wohin der Text geht.
   Die Begründung gehört daneben, nicht zwischen die Felder. */
function wegBadge(adresse, wolke, anbieter){
  let k, x;
  if(anbieter==='ohne'){ k='weg-neutral'; x=t('ohne KI'); }
  else if(!String(adresse||'').trim()){ k='weg-neutral'; x=t('kein Ziel gesetzt'); }
  else if(wolke && bleibtImHaus(adresse)){ k='weg-draussen'; x=t('Modell rechnet in der Cloud'); }
  else if(bleibtImHaus(adresse)){ k='weg-drinnen'; x=t('bleibt im Haus'); }
  else { k='weg-draussen'; x=t('geht nach außen'); }
  return '<span class="weg-badge '+k+'">'+x+'</span>';
}
/* Die lange Fassung für die Statuszeile nach dem Prüfen. */
function wegSatz(adresse, wolke, anbieter){
  if(anbieter==='ohne') return t('Ohne KI wird nichts umformuliert und nichts übersetzt.');
  if(!String(adresse||'').trim())
    return t('Noch keine Adresse eingetragen — erst sie entscheidet, wohin der Text geht.');
  if(wolke && bleibtImHaus(adresse))
    return t('Die Adresse ist dein Rechner — aber das gewählte Modell rechnet bei ollama in der Cloud.');
  return bleibtImHaus(adresse)
    ? t('Diese Adresse ist dein eigener Rechner oder dein Netz: der Mailtext bleibt im Haus.')
    : t('Diese Adresse ist ausserhalb: für jede KI-Anfrage verlässt der Mailtext den Rechner.');
}
function feldGruppe(text){
  return '    <div class="feld-label">'+text+'</div>\n';
}
function feldLabel(id, text){
  return '    <label class="feld-label" for="'+id+'">'+t(text)+'</label>\n';
}
function kiBlock(ki, ziel){
  if(!ki) return '    <h3 class="blockkopf">'+t('KI — Umformulieren und Übersetzen')+'</h3>\n'+
    '    <div class="hinweis" style="padding:0 0 8px;font-size:12px">\n'+
    '      '+t('Die KI-Einstellung konnte nicht gelesen werden.')+'</div>\n';
  window._kiStand=ki;
  const opsi=(ki.anbieter_liste||[]).map(a=>'<option value="'+a.id+'"'+
    (a.id===ki.anbieter?' selected':'')+'>'+esc(a.name)+'</option>').join('');
  const stile=(ki.stile||[]).map(s=>'<option value="'+s.id+'"'+
    (s.id===ki.stil?' selected':'')+'>'+esc(s.name)+'</option>').join('');
  const sprachen=['Deutsch','Englisch','Französisch','Spanisch','Italienisch','Polnisch',
    'Türkisch','Niederländisch','Russisch','Ukrainisch'];
  const umgebung=((ki.anbieter_liste||[]).find(a=>a.id===ki.anbieter)||{}).schluessel_umgebung
    || t('keine');
  return '    <h3 class="blockkopf">'+t('KI — Umformulieren und Übersetzen')+
      ' <span id="kiWeg">'+wegBadge(ki.url, ki.cloud, ki.anbieter)+'</span></h3>\n'+
    feldLabel('vKiAnbieter','Anbieter')+
    '    <select id="vKiAnbieter">'+opsi+'</select>\n'+
    feldLabel('vKiUrl','Adresse')+
    '    <input id="vKiUrl" placeholder="http://127.0.0.1:11434" value="'+esc(ki.url||'')+'">\n'+
    feldLabel('vKiModell','Modell')+
    '    <div class="feld-zeile">\n'+
    '      <input id="vKiModell" placeholder="'+t('z.B. qwen3:8b')+'"'+
      ' value="'+esc(ki.modell||'')+'">\n'+
    '      <button type="button" onclick="kiModelleLaden()">'+t('Modelle laden')+'</button>\n'+
    '      <button type="button" onclick="kiPruefen()">'+t('KI prüfen')+'</button>\n'+
    '    </div>\n'+
    '    <select id="kiModelle" style="display:none"></select>\n'+
    feldLabel('vKiSchluessel','API-Schlüssel')+
    '    <input id="vKiSchluessel" type="password" autocomplete="off" placeholder="'+
      (ki.schluessel_kurz
        ? t('gespeichert: ')+esc(ki.schluessel_kurz)+t(' — zum Behalten nichts tippen')
        : t('nur wenn der Anbieter einen will'))+'">\n'+
    '    <div class="feld-zeile feld-zwei">\n'+
    '      <div>'+feldLabel('vKiStil','Tonart')+
      '<select id="vKiStil">'+stile+'</select></div>\n'+
    '      <div>'+feldLabel('vUebZiel','Übersetzen nach')+
      '<select id="vUebZiel">'+sprachen.map(s=>'<option value="'+s+'"'+
        ((ziel||'Deutsch')===s?' selected':'')+'>'+s+'</option>').join('')+'</select></div>\n'+
    '    </div>\n'+
    '    <div id="kiStatus" class="feld-status'+(ki.bereit?' drinnen':' draussen')+'">\n'+
    '      '+esc(ki.hinweis||'')+(ki.bereit?'':(' · '+t('noch nicht einsatzbereit')))+'</div>\n'+
    '    <details class="klappst"><summary>'+t('Wo landet mein Text?')+'</summary>\n'+
    '      <p>'+t('Diese eine Auswahl gilt für beides: den Umformel-Knopf im Verfassen-Fenster und das Übersetzen einer Nachricht. Ohne KI wird nicht übersetzt, die Rechtschreibprüfung arbeitet trotzdem.')+'</p>\n'+
    '      <p>'+t('Die Adresse entscheidet, nicht der Dienstname: 127.0.0.1, 10.x, 192.168.x und 172.16–31.x bedeuten „bleibt im Haus“, alles andere schickt den Mailtext hinaus.')+'</p>\n'+
    '      <p>'+t('Ein Modell, das auf :cloud oder -cloud endet, rechnet bei ollama auswärts — auch wenn die Adresse dein eigener Rechner ist.')+'</p>\n'+
    '      <p>'+t('Für Claude, ChatGPT oder Gemini zählt der Schlüssel aus dem Entwicklerkonto — das Abo auf der Webseite allein reicht nicht und wird getrennt abgerechnet. Der Schlüssel liegt nur auf diesem Rechner (Datei ki.json, nur für dich lesbar) und geht nie an die Oberfläche; er kann auch in einer Umgebungsvariable stehen:')+' <b>'+esc(umgebung)+'</b></p>\n'+
    '    </details>\n';
}
/* Kleine Anfrage an den Dienst, damit man sieht, ob Adresse, Modell und
   Schluessel wirklich zusammenpassen — antes Speichern, dann fragen. */
async function kiPruefen(){
  zeigeHinweis(t('KI wird geprüft…'));
  try{
    const r=await fetch('/api/ki/test',{method:'POST',
      headers:{'Content-Type':'application/json'},body:'{}'});
    const d=await r.json();
    kiEinstellung=null;
    zeigeHinweis(d.meldung||(d.ok?t('Die KI antwortet'):t('Die KI antwortet nicht')));
  }catch(e){zeigeHinweis(t('Fehler: ')+e)}
}

async function kiModelleLaden(){
  const feld=document.getElementById('vKiModell'), liste=document.getElementById('kiModelle');
  if(!feld||!liste) return;
  // vorher speichern, damit die Modelle zum gewaehlten Anbieter gehören
  await fetch('/api/ki',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({anbieter:document.getElementById('vKiAnbieter').value,
      url:document.getElementById('vKiUrl').value.trim(),
      modell:feld.value.trim()})});
  const d=await (await fetch('/api/ki/modelle',{method:'POST',
    headers:{'Content-Type':'application/json'},body:'{}'})).json();
  const alle=(d.modelle||[]).slice().sort((a,b)=>
    (modellWolke(a)?1:0)-(modellWolke(b)?1:0)||a.localeCompare(b));
  liste.innerHTML='<option value="">'+t('Modell auswählen')+' ('+alle.length+')</option>'+
    alle.map(m=>'<option value="'+esc(m)+'">'+esc(m)+
      (modellWolke(m)?' — '+t('rechnet in der Cloud'):'')+'</option>').join('');
  liste.value='';
  liste.style.display=alle.length?'block':'none';
  // kiWegZeigen() lebt in einer anderen Funktion — ein input-Ereignis auf dem
  // Feld macht dasselbe und ist an keine Reihenfolge beim Aufbau gebunden.
  liste.onchange=()=>{ if(liste.value){ feld.value=liste.value;
    feld.dispatchEvent(new Event('input')); } };
  if(d.fehler) zeigeHinweis(d.fehler);
  else zeigeHinweis(t('Modelle geladen: ')+alle.length);
}

async function verbindungEditor(){
  const box=document.getElementById('lesen');
  // Verbindung, Pruefung und KI auf einmal holen — die Seite zeigt alles
  // zusammen, damit nicht dreimal aufeinander gewartet werden muss.
  const [v,rs,ki,gr]=await Promise.all([hole('/api/verbindung'),
    hole('/api/rechtschreibung').catch(()=>null),
    hole('/api/ki').catch(()=>null),
    hole('/api/gruppen').catch(()=>null)]);
  const ssh=v.modus==='ssh';
  // Was gepraft ist, brauchen die Bausteine unten — hier abgelegt, damit sie
  // beim Bau der Seite nicht noch einmal geholt werden muss.
  if(gr&&Array.isArray(gr.gruppen)) gruppenStand=gr;
  window._rsStand=rs||{}; window._pruefArt=v.pruefung||'buch';
  window._pruefSprachen=v.pruefung_sprachen||'de,en'; window._ltUrl=v.lt_url||'';
  box.innerHTML=ui('<h2>Wo läuft himalaya?</h2>'+
    '<div class="verfassen formular" style="border-top:0;padding-top:0">\n'+
    feldGruppe('himalaya läuft')+
    '    <label class="feld-kaesten-item"><input type="radio" name="vmodus" value="lokal" '+
      (ssh?'':'checked')+'> Auf diesem Rechner</label>\n'+
    '    <label class="feld-kaesten-item"><input type="radio" name="vmodus" value="ssh" '+
      (ssh?'checked':'')+'> Auf einem anderen Rechner (SSH)</label>\n'+
    '    <div id="sshFelder" style="display:'+(ssh?'block':'none')+'">\n'+
    feldLabel('vZiel','SSH-Ziel')+
    '      <input id="vZiel" placeholder="benutzer@rechner, z.B. benutzer@192.0.2.10" '+
      'value="'+esc(v.ssh_ziel||'')+'">\n'+
    feldLabel('vPfad','Pfad zu himalaya')+
    '      <input id="vPfad" placeholder="himalaya" value="'+esc(v.himalaya_pfad||'himalaya')+'">\n'+
    '      <details class="klappst"><summary>Welcher Schlüssel?</summary>\n'+
    '        <p>Der öffentliche SSH-Schlüssel dieses Rechners muss dort hinterlegt sein — '+
      'sonst kommt keine Verbindung zustande. Die Zugangsdaten zu den Postfächern bleiben '+
      'dort, hier sind sie nie nötig.</p>\n'+
    '      </details>\n'+
    '    </div>\n'+
    '    <label class="feld-kaesten-item"><input type="checkbox" id="vBilder" '+
      (v.bilder_laden?'checked':'')+'> Bilder aus Mails laden</label>\n'+
    '    <details class="klappst"><summary>Warum standardmäßig aus?</summary>\n'+
    '      <p>Fremde Bilder bleiben gesperrt. Ein eingebundenes Zählpixel verrät dem Absender '+
      'sonst, dass und wann du die Mail geöffnet hast — bei Newslettern passiert genau das.</p>\n'+
    '    </details>\n'+
    pruefBlock()+
    kiBlock(ki, v.uebersetzer_ziel)+
    gruppenBlock(gruppenStand)+
    '<h3 class="blockkopf">'+t('Sprache der Oberfläche')+'</h3>\n'+
    '<select id="vSprache">\n'+
    '      <option value="de"'+(hgIstEnglisch()?'':' selected')+'>Deutsch</option>\n'+
    '      <option value="en"'+(hgIstEnglisch()?' selected':'')+'>English</option>\n'+
    '    </select>\n'+
    '<div class="senden-zeile"><button id="vSpeichern" onclick="verbindungSpeichern()">Speichern und prüfen</button>'+
      '<span class="status" id="vStatus"></span></div>\n'+
    '</div>');
  document.querySelectorAll('input[name=vmodus]').forEach(r=>{
    r.onchange=()=>{document.getElementById('sshFelder').style.display=
      (r.value==='ssh'&&r.checked)?'block':'none'};
  });
  // Das Abzeichen folgt Adresse, Modell und Anbieter — sonst steht an der
  // Ueberschrift die Aussage von vor dem letzten Tipp.
  const kiWeg=document.getElementById('kiWeg'), kiUrlFeld=document.getElementById('vKiUrl'),
        kiModellFeld=document.getElementById('vKiModell');
  const kiWegZeigen=()=>{ if(!(kiWeg&&kiUrlFeld&&kiModellFeld)) return;
    const aus=document.getElementById('vKiAnbieter');
    kiWeg.innerHTML=wegBadge(kiUrlFeld.value, modellWolke(kiModellFeld.value),
      ((aus&&aus.value)||(window._kiStand||{}).anbieter||''));
  };
  if(kiUrlFeld) kiUrlFeld.addEventListener('input', kiWegZeigen);
  if(kiModellFeld) kiModellFeld.addEventListener('input', kiWegZeigen);
  // Anbieterwechsel: Adresse und Modell auf dessen Vorgabe setzen, sonst
  // sendet man beim naechsten Mal an die falsche Stelle.
  const kiAus=document.getElementById('vKiAnbieter');
  if(kiAus) kiAus.onchange=()=>{
    const a=((window._kiStand||{}).anbieter_liste||[]).find(x=>x.id===kiAus.value);
    if(!a) return;
    document.getElementById('vKiUrl').value=a.url||'';
    document.getElementById('vKiModell').value=a.modell||'';
    const alteListe=document.getElementById('kiModelle');
    if(alteListe){ alteListe.innerHTML=''; alteListe.style.display='none'; }
    kiWegZeigen();
    zeigeHinweis((a.hinweis||a.name)+' · '+wegSatz(a.url, /(-( |))?cloud$/i.test(a.modell||''), a.id));
    // Die Liste des neuen Anbieters gleich holen: bei 140 Modellen raeat niemand,
    // welcher Knopf sie zeigt. Ein leeres Schluesselfeld bedeutet nur „nichts
    // Neues tippen“, der gespeicherte Schluessel des Anbieters bleibt in Kraft.
    kiModelleLaden().catch(()=>{});
  };
  // Steht ein Anbieter bereit, die Modelliste gleich mitfuellen — sonst sieht
  // der Nutzer ein leeres Feld und muss erst rausraten, welcher Knopf hilft.
  if(ki && ki.bereit) kiModelleLaden().catch(()=>{});
}
async function verbindungSpeichern(){
  const st=document.getElementById('vStatus'),bt=document.getElementById('vSpeichern');
  const modus=document.querySelector('input[name=vmodus]:checked').value;
  bt.disabled=true;st.className='status';st.textContent=t('prüfe…');
  const r=await fetch('/api/verbindung',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({modus:modus,
      ssh_ziel:document.getElementById('vZiel')?.value.trim()||'',
      bilder_laden: !!document.getElementById('vBilder')?.checked,
      uebersetzer_ziel:document.getElementById('vUebZiel')?.value.trim()||'Deutsch',
      pruefung:document.getElementById('vPruefung')?.value||'buch',
      pruefung_sprachen:Array.from(document.querySelectorAll('.vPruefSprache:checked'))
        .map(c=>c.value).join(','),
      lt_url:document.getElementById('vLtUrl')?.value.trim()||'',
      himalaya_pfad:document.getElementById('vPfad')?.value.trim()||'himalaya'})});
  // Die KI-Einstellung liegt in ihrer eigenen Datei (Schluessel getrennt von
  // der Verbindung) — hier gleich mit, damit ein Knopf genuegt.
  const kiKnopf={anbieter:document.getElementById('vKiAnbieter')?.value,
    url:document.getElementById('vKiUrl')?.value.trim()||'',
    modell:document.getElementById('vKiModell')?.value.trim()||'',
    stil:document.getElementById('vKiStil')?.value};
  const schluesselFeld=document.getElementById('vKiSchluessel');
  if(schluesselFeld&&schluesselFeld.value.trim()) kiKnopf.schluessel=schluesselFeld.value.trim();
  await fetch('/api/ki',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(kiKnopf)}).catch(()=>null);
  kiEinstellung=null;
  // Gruppen gleich mit: sonst steht die Liste im Widerspruch zu dem, was
  // gerade im Formular eingetragen ist.
  const gruppenDaten=gruppenAusFormular();
  const grAntwort=await fetch('/api/gruppen',{method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(gruppenDaten)}).then(r=>r.json()).catch(()=>null);
  if(grAntwort&&!grAntwort.error) gruppenStand=grAntwort;
  const d=await r.json();
  bt.disabled=false;
  const sprache=document.getElementById('vSprache');
  if(sprache && sprache.value!==hgSprache()){hgSpracheSetzen(sprache.value);return}
  if(d.error){st.className='status fehler';st.textContent=d.error;return}
  if(d.erreichbar){
    st.className='status ok';
    st.textContent=hgIstEnglisch()
      ?('Connected — '+d.konten+' account'+(d.konten===1?'':'s')+' found. Reloading…')
      :('Verbunden — '+d.konten+(d.konten===1?' Konto':' Konten')+' gefunden. Lade neu…');
    setTimeout(()=>{document.getElementById('kontenliste').innerHTML='lade…';ladeKonten()},1200);
  }else{
    st.className='status fehler';
    st.textContent=t('Gespeichert, aber keine Verbindung: ')+d.meldung;
  }
}
async function ladeKonten(){
  const d=await hole('/api/accounts');
  const el=document.getElementById('kontenliste');
  // "No configuration found" ist kein Defekt, sondern der Normalfall beim
  // ersten Start: dann gehoert der Einrichtungsassistent hin, nicht der
  // rohe Fehlertext von himalaya.
  const keineKonfig = d.error && /no configuration|config.*not found/i.test(d.error);
  if(d.error && !keineKonfig){el.textContent=t('Fehler: ')+d.error;return}
  el.innerHTML='';
  const liste=(d.accounts||[]);
  if(keineKonfig || !liste.length){kontoAssistent();return}

  // Nach Gruppen buendeln. Die Gruppe kommt vom Server aus der Domain, die
  // Reihenfolge bestimmt er ebenfalls — hier wird nur gezeichnet.
  const reihenfolge=[],nachGruppe={};
  liste.forEach(a=>{
    const g=a.gruppe||'';
    if(!nachGruppe[g]){nachGruppe[g]=[];reihenfolge.push(g)}
    nachGruppe[g].push(a);
  });
  // Gespeicherte Reihenfolge gilt; Gruppen, die dort noch nicht stehen,
  // haengen hinten an, statt zu verschwinden.
  const gespeichert=Array.isArray(d.ordnung)?d.ordnung:[];
  const sortiert=gespeichert.filter(g=>nachGruppe[g]);
  reihenfolge.forEach(g=>{if(sortiert.indexOf(g)<0)sortiert.push(g)});

  sortiert.forEach(g=>{
    const block=document.createElement('div');
    block.className='kontogruppe';
    if(g){
      const titel=document.createElement('div');
      titel.className='kontogruppe-titel';
      const pfeile=document.createElement('span');
      pfeile.className='gruppen-pfeile';
      [['▲',-1],['▼',1]].forEach(([zeichen,richtung])=>{
        const b=document.createElement('button');
        b.type='button';b.textContent=zeichen;
        b.title=richtung<0?t('Gruppe nach oben'):t('Gruppe nach unten');
        b.onclick=ev=>{ev.stopPropagation();gruppeVerschieben(g,richtung)};
        pfeile.appendChild(b);
      });
      const name=document.createElement('span');
      name.className='gruppenname';name.textContent=g;
      titel.appendChild(name);titel.appendChild(pfeile);
      titel.draggable=true;
      titel.addEventListener('dragstart',ev=>{
        gezogeneGruppe=g;
        ev.dataTransfer.setData('text/plain',g);
        ev.dataTransfer.effectAllowed='move';
        block.classList.add('wird-gezogen');
      });
      titel.addEventListener('dragend',()=>{
        gezogeneGruppe=null;
        document.querySelectorAll('.kontogruppe').forEach(x=>x.classList.remove('wird-gezogen','zielecke'));
      });
      block.appendChild(titel);
    }
    // Standardkonto nach oben, sonst nach Anzeigename — der Server liefert
    // alphabetisch nach Kontoname, und "dekojuwelen-ashley" vor "Dekojuwelen.de"
    // liest sich unordentlich.
    nachGruppe[g].sort((x,y)=>{
      if(!!y.default!==!!x.default)return y.default?1:-1;
      return String(x.display_name||x.name).localeCompare(String(y.display_name||y.name),'de');
    });
    nachGruppe[g].forEach(a=>block.appendChild(kontoZeile(a)));
    el.appendChild(block);
  });
}

/* Gruppenreihenfolge aendern — per Pfeil oder durch Ziehen der Ueberschrift.
   Gespeichert wird die Reihenfolge der Ueberschriften, wie sie gerade dastehen. */
let gezogeneGruppe=null;

function gruppenNamen(){
  return [...document.querySelectorAll('.kontogruppe-titel .gruppenname')].map(e=>e.textContent);
}

async function ordnungSpeichern(reihe){
  try{
    const r=await (await fetch('/api/konten/ordnung',{method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ordnung:reihe})})).json();
    if(r.error){zeigeHinweis(r.error);return false}
  }catch(e){zeigeHinweis(String(e));return false}
  return true;
}

async function nachUmsortieren(){
  await ladeKonten();
  // Auswahl nicht verlieren: Konto wieder oeffnen, wenn es eines gab.
  if(konto){
    const el=document.querySelector('.konto[data-name="'+konto.replace(/"/g,'')+'"]');
    if(el)waehleKonto(konto,el);
  }
}

async function gruppeVerschieben(gruppe,richtung){
  const reihe=gruppenNamen();
  const i=reihe.indexOf(gruppe),j=i+richtung;
  if(i<0||j<0||j>=reihe.length)return;
  const merk=reihe[i];reihe[i]=reihe[j];reihe[j]=merk;
  if(!await ordnungSpeichern(reihe))return;
  await nachUmsortieren();
}

/* Ablegen auf einer anderen Gruppe: die gezogene Ueberschrift landet dort. */
document.addEventListener('dragover',ev=>{
  const block=ev.target.closest&&ev.target.closest('.kontogruppe');
  if(!block||!gezogeneGruppe)return;
  ev.preventDefault();
  document.querySelectorAll('.kontogruppe').forEach(b=>b.classList.remove('zielecke'));
  if((block.querySelector('.gruppenname')||{}).textContent!==gezogeneGruppe)block.classList.add('zielecke');
});

document.addEventListener('drop',async ev=>{
  const block=ev.target.closest&&ev.target.closest('.kontogruppe');
  if(!block||!gezogeneGruppe)return;
  ev.preventDefault();
  const ziel=(block.querySelector('.gruppenname')||{}).textContent;
  const reihe=gruppenNamen().filter(g=>g!==gezogeneGruppe);
  const pos=reihe.indexOf(ziel);
  reihe.splice(pos<0?reihe.length:pos,0,gezogeneGruppe);
  gezogeneGruppe=null;
  document.querySelectorAll('.kontogruppe').forEach(b=>b.classList.remove('zielecke','wird-gezogen'));
  await ordnungSpeichern(reihe);
  await nachUmsortieren();
});

/* Eine Zeile der Kontenliste: Anzeigename oben, Adresse klein darunter.
   Die Adresse ist wichtiger als der Name — jeder kann sich "Bank" nennen. */
function kontoZeile(a){
  const div=document.createElement('div');
  div.className='konto';div.dataset.name=a.name;
  div.innerHTML='<span class="konto-kopf"><span class="kontoname">'+
      esc(a.display_name||a.name)+'</span>'+
      (a.default?'<span class="standard" title="'+t('Standardkonto')+'">★</span>':'')+
    '</span>'+
    '<span class="kontoadresse">'+esc(a.email||a.name)+'</span>';
  const stift=document.createElement('button');
  stift.type='button';stift.className='umbenennen';
  stift.title=t('Anzeigename ändern');stift.textContent='✎';
  stift.onclick=ev=>{ev.stopPropagation();kontoUmbenennen(a,div)};
  div.appendChild(stift);
  div.onclick=()=>kontoKlick(a,div);
  return div;
}

/* Anzeigename an Ort und Stelle aendern. Der Kontoname (der Schluessel in
   himalaya) bleibt unangetastet, sonst verlieren Signatur-Gruppen und
   Mailbox-Aliase ihren Bezug. */
function kontoUmbenennen(a,div){
  const alt=a.display_name||a.name;
  const feld=document.createElement('input');
  feld.className='konto-feld';feld.type='text';feld.value=alt;
  feld.setAttribute('aria-label',t('Anzeigename'));
  const nameEl=div.querySelector('.kontoname');
  nameEl.replaceWith(feld);
  feld.focus();feld.select();
  let erledigt=false;
  const zurueck=(wert)=>{
    const span=document.createElement('span');
    span.className='kontoname';span.textContent=wert;
    feld.replaceWith(span);
  };
  const beenden=async(speichern)=>{
    if(erledigt)return;erledigt=true;
    const neu=(feld.value||'').trim();
    if(!speichern||!neu||neu===alt){zurueck(alt);return}
    let r={};
    try{
      r=await (await fetch('/api/konto/anzeigename',{method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({account:a.name,anzeigename:neu})})).json();
    }catch(e){r={error:String(e)}}
    if(r.error){zurueck(alt);zeigeHinweis(r.error);return}
    a.display_name=neu;zurueck(neu);
  };
  feld.onkeydown=ev=>{
    if(ev.key==='Enter'){ev.preventDefault();beenden(true)}
    else if(ev.key==='Escape'){ev.preventDefault();beenden(false)}
  };
  feld.onblur=()=>beenden(true);
}

/* ---------------------------------------------------------------- Konten */
async function kontoAssistent(){
  const box=document.getElementById('lesen');
  box.innerHTML=ui('<h2>Konto einrichten</h2>'+
    '<div class="hinweis" style="padding:0 0 14px">Trag deine E-Mail-Adresse und das Passwort ein — '+
    'die Servereinstellungen erkennt die App meist selbst. Nichts hiervon verlässt deinen Rechner.</div>'+
    '<div class="verfassen" style="border-top:0;padding-top:0">'+
      '<input id="kEmail" placeholder="E-Mail-Adresse" autocomplete="username">'+
      '<input id="kPass" type="password" placeholder="Passwort" autocomplete="current-password">'+
      '<input id="kName" placeholder="Anzeigename (optional)">'+
      '<div id="kHinweis" class="hinweis" style="padding:8px 0;display:none"></div>'+
      '<details style="margin:6px 0 10px"><summary style="cursor:pointer;color:#8fa0b8;font-size:12.5px">'+
        'Server selbst eintragen</summary>'+
        '<input id="kImap" placeholder="IMAP-Server (z.B. imap.gmx.net)" style="margin-top:8px">'+
        '<input id="kImapPort" placeholder="IMAP-Port (993)" value="993">'+
        '<input id="kSmtp" placeholder="SMTP-Server (z.B. mail.gmx.net)">'+
        '<input id="kSmtpPort" placeholder="SMTP-Port (465)" value="465">'+
      '</details>'+
      '<div class="senden-zeile"><button id="kSpeichern" onclick="kontoSpeichern()">Konto hinzufügen</button>'+
        '<span class="status" id="kStatus"></span></div>'+
    '</div>');
  const mail=document.getElementById('kEmail');
  mail.addEventListener('blur',async()=>{
    const adresse=mail.value.trim();
    if(!adresse.includes('@'))return;
    const r=await fetch('/api/konto/pruefen',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:adresse})});
    const d=await r.json();
    const hin=document.getElementById('kHinweis');
    if(d.imap_host){
      document.getElementById('kImap').value=d.imap_host;
      document.getElementById('kImapPort').value=d.imap_port;
      document.getElementById('kSmtp').value=d.smtp_host;
      document.getElementById('kSmtpPort').value=d.smtp_port;
    }
    if(d.hinweis){
      hin.style.display='block';
      hin.innerHTML='<b>Hinweis:</b> '+esc(d.hinweis);
    }else{hin.style.display='none'}
  });
  mail.focus();
}
async function kontoSpeichern(){
  const st=document.getElementById('kStatus'),bt=document.getElementById('kSpeichern');
  const daten={
    email:document.getElementById('kEmail').value.trim(),
    passwort:document.getElementById('kPass').value,
    anzeigename:document.getElementById('kName').value.trim(),
    imap_host:document.getElementById('kImap').value.trim(),
    imap_port:document.getElementById('kImapPort').value.trim()||993,
    smtp_host:document.getElementById('kSmtp').value.trim(),
    smtp_port:document.getElementById('kSmtpPort').value.trim()||465
  };
  if(!daten.email||!daten.passwort){
    st.className='status fehler';st.textContent=t('E-Mail und Passwort sind nötig.');return;
  }
  bt.disabled=true;st.className='status';st.textContent=t('prüfe Zugangsdaten…');
  const r=await fetch('/api/konto/anlegen',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(daten)});
  const d=await r.json();
  bt.disabled=false;
  if(d.error){st.className='status fehler';st.textContent=d.error;return}
  st.className='status ok';
  st.textContent=hgIstEnglisch()
    ?('Account “'+d.name+'” set up. Reloading…')
    :('Konto „'+d.name+'" eingerichtet. Lade neu…');
  setTimeout(()=>{document.getElementById('kontenliste').innerHTML='lade…';ladeKonten()},1200);
}
/* Ein Klick oeffnet das Konto samt Ordnern, ein zweiter Klick auf dasselbe
   Konto schliesst es wieder — die Liste wird sonst lang und laesst sich nicht
   mehr zuklappen. */
function kontoKlick(a,div){
  if(konto===a.name && div.classList.contains('aktiv')){kontoSchliessen(div);return}
  waehleKonto(a.name,div);
}

function kontoSchliessen(div){
  konto=null;mail=null;
  document.querySelectorAll('.konto').forEach(k=>k.classList.remove('aktiv'));
  if(div)div.classList.remove('aktiv');
  document.querySelectorAll('.ordnerblock').forEach(b=>b.remove());
  document.getElementById('listenkopf').textContent='';
  const liste=document.getElementById('liste');
  liste.querySelectorAll('.mail,.ladehinweis').forEach(m=>m.remove());
  document.getElementById('lesen').innerHTML=ui('<div class="hinweis">'+t('Konto wählen')+'</div>');
}

async function waehleKonto(name,el){
  konto=name;mail=null;ordner='INBOX';
  document.querySelectorAll('.konto').forEach(k=>k.classList.remove('aktiv'));
  if(el)el.classList.add('aktiv');
  document.querySelectorAll('.ordnerblock').forEach(b=>b.remove());
  const block=document.createElement('div');block.className='ordnerblock';
  el.after(block);
  const m=await hole('/api/mailboxes?account='+encodeURIComponent(name));
  const boxen=(m.mailboxes||[]);
  // Der Eingangsordner heisst je Provider anders ("Inbox", "INBOX", "Posteingang").
  const eingang=boxen.find(b=>(b.name||'').toLowerCase()==='inbox');
  if(eingang) ordner=eingang.name;
  if(!boxen.length){
    const o=document.createElement('div');o.className='ordner aktiv';o.textContent=ordner;
    o.onclick=()=>{ordner=o.textContent;ladeListe()};block.appendChild(o);
  }
  boxen.forEach(b=>{
    const o=document.createElement('div');
    o.className='ordner'+(b.name===ordner?' aktiv':'');
    o.textContent=ordnerName(b.name);
    o.onclick=()=>{document.querySelectorAll('.ordner').forEach(x=>x.classList.remove('aktiv'));
                   o.classList.add('aktiv');ordner=b.name;ladeListe();};
    block.appendChild(o);
  });
  ladeListe();
}
async function ladeListe(){
  document.getElementById('listenkopf').textContent=konto+' · '+ordner;
  const box=document.getElementById('liste');
  box.querySelectorAll('.mail,.ladehinweis,.trenner').forEach(m=>m.remove());
  const d=await hole('/api/list?account='+encodeURIComponent(konto)+
                     '&mailbox='+encodeURIComponent(ordner));
  if(d.error){box.insertAdjacentHTML('beforeend',ui(
    '<div class="hinweis ladehinweis">Fehler: '+esc(d.error)+'</div>'));return}
  // 'linien' ist die duenne Linie unter jeder Mail. Wer sie ausmacht, trennt
  // nur noch ueber die Gruppen.
  box.classList.toggle('ohne-linien', !gruppenStand.linien);
  const en=d.envelopes||[];
  if(gruppenStand.an && (gruppenStand.gruppen||[]).length) gruppenListe(box,en);
  else en.forEach(e=>box.appendChild(mailZeile(e)));
  if(!en.length)
    box.insertAdjacentHTML('beforeend',ui('<div class="hinweis ladehinweis">Keine Nachrichten</div>'));
}
function gruppenListe(box,en){
  // Gruppen in der Reihenfolge ihrer neuesten Mail, ohne Zuordnung zuletzt.
  const koerbe={},neuste={};
  en.forEach(e=>{
    const abs=(e.from&&e.from[0])||{};
    const g=gruppeDer(abs.email||'')||'__ohne__';
    (koerbe[g]=koerbe[g]||[]).push(e);
    const d=Date.parse(e.date)||0;
    if(d>(neuste[g]||0)) neuste[g]=d;
  });
  const namen=Object.keys(koerbe).sort((a,b)=>
    (a==='__ohne__')-(b==='__ohne__') || (neuste[b]||0)-(neuste[a]||0) ||
    String(a).localeCompare(String(b),'de'));
  namen.forEach(n=>{
    if(n!=='__ohne__'||namen.length>1){
      box.insertAdjacentHTML('beforeend',ui(
        '<div class="trenner"><span>'+
        esc(n==='__ohne__'?t('Ohne Gruppe'):n)+'</span><i>'+koerbe[n].length+'</i></div>'));
    }
    koerbe[n].forEach(e=>box.appendChild(mailZeile(e)));
  });
}

const ORDNER_DE={'inbox':'Posteingang','sent':'Gesendet','sent items':'Gesendet',
 'sent messages':'Gesendet','drafts':'Entwürfe','trash':'Papierkorb',
 'deleted items':'Papierkorb','junk':'Spam','junk mail':'Spam','spam':'Spam',
 'archive':'Archiv','archives':'Archiv','outbox':'Postausgang'};
const ORDNER_EN={'inbox':'Inbox','sent':'Sent','sent items':'Sent',
 'sent messages':'Sent','drafts':'Drafts','trash':'Trash',
 'deleted items':'Trash','junk':'Junk','junk mail':'Junk','spam':'Junk',
 'archive':'Archive','archives':'Archive','outbox':'Outbox'};
function ordnerName(name){
  const k=(name||'').toLowerCase();
  const tabelle=hgIstEnglisch()?ORDNER_EN:ORDNER_DE;
  return tabelle[k]||name;
}
function zeitKurz(iso){
  const d=new Date(iso);
  if(isNaN(d))return (iso||'').slice(11,16);
  const jetzt=new Date();
  const gleichTag=d.toDateString()===jetzt.toDateString();
  const gestern=new Date(jetzt); gestern.setDate(jetzt.getDate()-1);
  const sprache=hgDatumLocale();
  if(gleichTag)return d.toLocaleTimeString(sprache,{hour:'2-digit',minute:'2-digit'});
  if(d.toDateString()===gestern.toDateString())return t('gestern');
  if(jetzt-d<6*86400000)return d.toLocaleDateString(sprache,{weekday:'short'})+'.';
  return d.toLocaleDateString(sprache,{day:'2-digit',month:'2-digit',year:'2-digit'});
}
function absenderKopf(von){
  // "Anna Berger <a@b.de>" -> Name fett, Adresse in Monospace, per Klick kopierbar.
  // Wer eine Mail prueft, will oft genau diese Adresse weiterverwenden.
  const m=(von||'').match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  const name=m?m[1].trim():'';
  const adresse=m?m[2].trim():(von||'').trim();
  if(!adresse)return '<span class="kopf-name">'+esc(von||'')+'</span>';
  return (name?'<span class="kopf-name">'+esc(name)+'</span> ':'')+
    '<span class="kopf-adresse" title="Adresse kopieren" '+
    'onclick="adresseKopieren(this)">'+esc(adresse)+'</span>';
}
function adresseKopieren(el){
  const text=el.textContent;
  const fertig=()=>{const alt=el.textContent;el.textContent=t('kopiert');el.classList.add('kopiert');
    setTimeout(()=>{el.textContent=alt;el.classList.remove('kopiert')},1100)};
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(fertig).catch(()=>{});
  }else{
    const t=document.createElement('textarea');t.value=text;document.body.appendChild(t);
    t.select();try{document.execCommand('copy');fertig()}catch(e){}
    document.body.removeChild(t);
  }
}
function zeitLang(iso){
  const d=new Date(iso);
  if(isNaN(d))return iso||'';
  const sprache=hgDatumLocale();
  return d.toLocaleDateString(sprache,{day:'2-digit',month:'2-digit',year:'numeric'})+
         ', '+d.toLocaleTimeString(sprache,{hour:'2-digit',minute:'2-digit'})+t(' Uhr');
}
function initialen(name){
  const sauber=(name||'?').replace(/["'<>,]/g,'').trim();
  const teile=sauber.split(/[\s.@_-]+/).filter(Boolean);
  if(!teile.length)return '?';
  if(teile.length===1)return teile[0].slice(0,1).toUpperCase();
  return (teile[0][0]+teile[1][0]).toUpperCase();
}
function istGelesen(e){
  // himalaya liefert flags entweder als Strings ("seen") oder als Objekte
  // ({raw:"\\Seen", iana:"seen"}). Fruher wurde nur auf "flags nicht leer"
  // geprueft — damit galt eine markierte, aber ungelesene Mail ($\Flagged ohne
  // $\Seen) faelschlich als gelesen.
  return (e.flags||[]).some(f=>{
    const n=(typeof f==='string'?f:(f.iana||f.raw||'')).toLowerCase();
    return n.indexOf('seen')>=0;
  });
}
/* ---- Absender-Gruppen -----------------------------------------------------
   Der Nutzer steckt Adressen in Gruppen wie „Kunden" oder „Familie". Die Liste
   zeigt die Mails gruppenweise und zieht zwischen zwei Gruppen eine Trennlinie.
   „@firma.de" gilt fuer die ganze Domain, alles andere ist eine volle Adresse.
   Die Zuordnung liegt in gruppen.json auf diesem Rechner — himalaya ruehrt sie
   nicht an, Zugangsworte schon gar nicht. */
let gruppenStand={an:true,gruppen:[]};

async function gruppenLaden(){
  const d=await hole('/api/gruppen').catch(()=>null);
  if(d&&Array.isArray(d.gruppen)) gruppenStand=d;
}

function gruppeDer(adresse){
  const a=(adresse||'').trim().toLowerCase();
  if(!a) return '';
  for(const g of (gruppenStand.gruppen||[])){
    for(const m of (g.adressen||[])){
      if(m.charAt(0)==='@' ? a.slice(-m.length)===m : a===m) return g.name;
    }
  }
  return '';
}

function zuGruppen(gruppen,adresse,name){
  // Dasselbe Spiel wie gruppen.zuordnen(): alte Zuordnung raus, neue rein.
  const a=(adresse||'').trim().toLowerCase();
  name=(name||'').trim();
  const out=(gruppen||[]).map(g=>({name:g.name,adressen:(g.adressen||[]).filter(x=>x!==a)}));
  if(name){
    const treffer=out.filter(g=>g.name.toLowerCase()===name.toLowerCase())[0];
    if(treffer) treffer.adressen.push(a);
    else out.push({name:name,adressen:[a]});
  }
  return out.filter(g=>g.adressen.length);
}

async function gruppeZuteilen(adresse){
  if(!adresse){alert(t('Diese Mail hat keine Absenderadresse'));return}
  const bisher=gruppeDer(adresse);
  const namen=(gruppenStand.gruppen||[]).map(g=>g.name);
  const frage=t('Gruppe für')+' '+adresse+
    (namen.length?' — '+t('vorhanden: ')+namen.join(', '):'');
  const eingabe=prompt(frage,bisher||'');
  if(eingabe===null) return;                 // abgebrochen, nichts veraendern
  const antwort=await fetch('/api/gruppen',{method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({an:gruppenStand.an,
      gruppen:zuGruppen(gruppenStand.gruppen,adresse,eingabe)})})
    .then(r=>r.json()).catch(()=>null);
  if(!antwort||antwort.error){
    alert(t('Fehler: Speichern nicht möglich'));return}
  gruppenStand=antwort;
  await ladeListe();
  zeigeHinweis(eingabe.trim()
    ? t('Zugeordnet: ')+adresse+' → '+eingabe.trim()
    : t('Aus allen Gruppen genommen: ')+adresse);
}

function gruppenZeile(g){
  return '      <div class="gruppe-zeile">\n'+
    '        <input class="gName" placeholder="'+t('Name')+'" value="'+esc(g.name||'')+'">\n'+
    '        <textarea class="gAdressen" rows="2" spellcheck="false" '+
      'placeholder="kunde@firma.de&#10;@firma.de">'+esc((g.adressen||[]).join('\n'))+'</textarea>\n'+
    '        <button type="button" class="gLoesch" title="'+t('Gruppe löschen')+'" '+
      'onclick="gruppeLoeschen(this)">✕</button>\n'+
    '      </div>\n';
}

function gruppenBlock(g){
  const zeilen=(g.gruppen||[]).map(gruppenZeile).join('');
  return '    <h3 class="blockkopf">'+t('Gruppen der Mail-Liste')+'</h3>\n'+
    '    <label class="feld-kaesten-item"><input type="checkbox" id="gAn" '+
      (g.an?'checked':'')+'> '+t('Mails nach Gruppen sortieren')+'</label>\n'+
    '    <label class="feld-kaesten-item"><input type="checkbox" id="gLinien" '+
      (g.linien?'checked':'')+'> '+t('Dünne Linie unter jeder Mail')+'</label>\n'+
    '    <div id="gZeilen">\n'+zeilen+'    </div>\n'+
    '    <div class="feld-zeile"><button type="button" onclick="gruppeHinzufuegen()">'+
      t('Gruppe anlegen')+'</button></div>\n'+
    '    <details class="klappst"><summary>'+t('Wie werden Adressen erkannt?')+'</summary>\n'+
    '      <p>'+t('Eine Adresse genau, mit @ davor die ganze Domain: @firma.de zählt für alle bei firma.de. Die Zuordnung speichert nur dieser Rechner.')+'</p>\n'+
    '    </details>\n';
}

function gruppeHinzufuegen(){
  const box=document.getElementById('gZeilen');
  if(!box) return;
  box.insertAdjacentHTML('beforeend',gruppenZeile({name:'',adressen:[]}));
  const letzte=box.lastElementChild;
  if(letzte) letzte.querySelector('.gName').focus();
}

function gruppeLoeschen(knopf){
  const zeile=knopf.closest('.gruppe-zeile');
  if(zeile) zeile.remove();
}

function gruppenAusFormular(){
  const an=document.getElementById('gAn');
  const gruppen=Array.from(document.querySelectorAll('#gZeilen .gruppe-zeile')).map(z=>({
    name:(z.querySelector('.gName')||{}).value?.trim()||'',
    adressen:((z.querySelector('.gAdressen')||{}).value||'')
      .split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean)
  })).filter(g=>g.name&&g.adressen.length);
  const linien=document.getElementById('gLinien');
  return {an:!!(an&&an.checked),linien:linien?linien.checked:true,gruppen:gruppen};
}

function mailZeile(e){
  const abs=(e.from&&e.from[0])||{};
  const name=(abs.name||'').trim();
  const adresse=(abs.email||'').trim();
  // Zur Spam-Erkennung gehoert die echte Adresse, nicht nur der Anzeigename:
  // jeder kann sich "Sparkasse" nennen. Steht ein Name da, wird die Adresse
  // darunter gezeigt; ohne Namen ist sie selbst die erste Zeile.
  const oben=name||adresse||t('(unbekannt)');
  const div=document.createElement('div');
  div.className='mail'+(istGelesen(e)?'':' ungelesen');
  div.innerHTML='<div class="von"><span title="'+esc(oben)+'">'+esc(oben)+'</span>'+
      '<span>'+esc(zeitKurz(e.date))+'</span></div>'+
    (name&&adresse?'<div class="adresse" title="'+esc(adresse)+'">'+esc(adresse)+'</div>':'')+
    '<div class="betreff">'+esc(e.subject||t('(ohne Betreff)'))+'</div>';
  div.onclick=()=>lese(e.id,div,e);
  if(gruppenStand.an){
    const chip=document.createElement('button');
    const Name=gruppeDer(adresse);
    chip.className='gruppen-chip'+(Name?' gesetzt':'');
    chip.textContent=Name||('+'+t('Gruppe'));
    chip.title=t('Absender einer Gruppe zuordnen');
    chip.onclick=(ev)=>{ev.stopPropagation();gruppeZuteilen(adresse||name);};
    div.appendChild(chip);
  }
  return div;
}
async function lese(id,el,env){
  mail=id;
  document.querySelectorAll('.mail').forEach(m=>m.classList.remove('aktiv'));
  if(el)el.classList.add('aktiv');
  const box=document.getElementById('lesen');
  box.innerHTML=ui('<div class="hinweis">lade…</div>');
  const d=await hole('/api/read?account='+encodeURIComponent(konto)+'&id='+encodeURIComponent(id)+
                     '&mailbox='+encodeURIComponent(ordner));
  if(d.error){box.innerHTML=ui('<div class="hinweis">Fehler: '+esc(d.error)+'</div>');return}
  // Betreff/Absender aus der Liste als Rueckfall: die Lese-API liefert sie
  // gelegentlich nicht (anderer Ordnername, exotische Mail).
  const envBetreff=(env&&env.subject)||'';
  const envVon=(env&&env.from&&env.from[0])?(env.from[0].name?env.from[0].name+(env.from[0].email?' <'+env.from[0].email+'>':''):(env.from[0].email||'')):'';
  const betreff=d.subject||envBetreff||'';
  const von=d.from||envVon||'';
  const anhangHtml=anhangListe(konto,id,ordner,d.anhaenge||[],!!d.virenscanner);
  box.innerHTML='<h2>'+esc(betreff||t('(ohne Betreff)'))+'</h2>'+
    '<div class="meta">'+absenderKopf(von)+'  ·  '+esc(zeitLang(d.date))+'</div>'+
    anhangHtml+
    ui('<div class="knopfleiste">'+
      '<button onclick="antworten()" title="Antworten (A)">\u21a9 Antworten</button>'+
      '<button onclick="weiterleiten()" title="Weiterleiten (W)">\u21aa Weiterleiten</button>'+
      '<button onclick="alsGelesen()" title="Als gelesen oder ungelesen markieren">\u25cf Gelesen</button>'+
      '<button onclick="loeschen()" title="In den Papierkorb (Entf)">\u2715 Löschen</button>'+
      '<button onclick="uebersetzen()" title="Nachricht übersetzen">\u21c4 Übersetzen</button>'+
    '</div>')+
    mailansicht(d)+
    '<div id="uebersetzung"></div>'+
    '<div id="editorbereich"></div>';
  window._letzte={subject:betreff, from:von, date:d.date||'', body:d.body||''};
  // Gelesene Nachricht nicht weiter als ungelesen anzeigen
  if(el&&el.classList.contains('ungelesen')){
    el.classList.remove('ungelesen');
    fetch('/api/flag',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({account:konto,id:id,mailbox:ordner,gelesen:true})}).catch(()=>{});
  }
}
function editorHtml(){
  return ui('<div class="verfassen">'+
    '<input id="fAn" spellcheck="false" autocapitalize="off" placeholder="An (mehrere mit Komma trennen)">'+
    '<input id="fCc" placeholder="Cc (optional)">'+
    '<input id="fBetreff" spellcheck="true" placeholder="Betreff">'+
    '<div class="toolbar">'+
      '<button onmousedown="event.preventDefault();fmt(\'bold\')" title="Fett"><b>B</b></button>'+
      '<button onmousedown="event.preventDefault();fmt(\'italic\')" title="Kursiv"><i>I</i></button>'+
      '<button onmousedown="event.preventDefault();fmt(\'underline\')" title="Unterstrichen"><u>U</u></button>'+
      '<button onmousedown="event.preventDefault();fmt(\'strikeThrough\')" title="Durchgestrichen"><s>S</s></button>'+
      '<select onchange="fmtWert(\'fontSize\',this.value)"><option value="">Größe</option>'+
        '<option value="1">klein</option><option value="3">normal</option>'+
        '<option value="5">groß</option><option value="6">sehr groß</option></select>'+
      '<select onchange="fmtWert(\'fontName\',this.value)"><option value="">Schrift</option>'+
        '<option value="Arial">Arial</option><option value="Georgia">Georgia</option>'+
        '<option value="Courier New">Courier</option><option value="Verdana">Verdana</option></select>'+
      '<input type="color" value="#111111" onchange="fmtWert(\'foreColor\',this.value)" title="Schriftfarbe">'+
      '<input type="color" value="#ffff00" onchange="fmtWert(\'hiliteColor\',this.value)" title="Textmarker">'+
      '<button onmousedown="event.preventDefault();fmt(\'insertUnorderedList\')" title="Aufzählung">•</button>'+
      '<button onmousedown="event.preventDefault();fmt(\'insertOrderedList\')" title="Nummerierung">1.</button>'+
      '<button onmousedown="event.preventDefault();linkEinfuegen()" title="Link">Link</button>'+
      '<button onmousedown="event.preventDefault();fmt(\'removeFormat\')" title="Formatierung entfernen">×</button>'+
      '<span class="ts-kiel"></span>'+      '<button onmousedown="event.preventDefault();rsPruefen(false)" title="'+t('Rechtschreibung prüfen')+
        '" id="rsKnopf">'+t('Rechtschreibung')+'</button>'+      '<button onmousedown="event.preventDefault();kiFeldOeffnen()" title="'+t('Text mit der gewählten KI umformulieren')+
        '" id="kiKnopf">KI</button>'+    '</div>'+    '<div id="editor" contenteditable="true" spellcheck="false" lang="de"></div>'+    '<div id="rsFeld" class="rs-feld"></div>'+    '<div id="kiFeld" class="ki-feld" style="display:none"></div>'+    '<div class="senden-zeile"><button id="sendenbtn" onclick="senden()">Senden</button>'+      '<span class="status" id="sendestatus"></span></div></div>');
}
function fmt(b){document.getElementById('editor').focus();document.execCommand(b,false,null)}
function fmtWert(b,w){document.getElementById('editor').focus();document.execCommand(b,false,w)}
function linkEinfuegen(){
  const u=prompt(t('Adresse (https://…):'));if(!u)return;
  document.getElementById('editor').focus();document.execCommand('createLink',false,u);
}
async function sigFuer(){
  if(signaturCache===null){
    const d=await hole('/api/signaturen');
    signaturCache=(d.gruppen||{});
  }
  const gruppe=(konto||'').includes('-')?(konto||'').split('-')[0]:(konto||'');
  const eintrag=signaturCache[gruppe];
  return (eintrag&&eintrag.html)||'';
}
async function oeffneEditor(v){
  const bereich=document.getElementById('editorbereich');
  if(!bereich)return;
  bereich.innerHTML=editorHtml();
  document.getElementById('fAn').value=v.an||'';
  document.getElementById('fCc').value=v.cc||'';
  document.getElementById('fBetreff').value=v.betreff||'';
  const ed=document.getElementById('editor');
  const sig=await sigFuer();
  // Die Signatur kommt in ein eigenes Feld: sie wird nicht mitgeprueft und
  // nicht umformuliert — man schreibt sie nicht, und sie ist kein Text,
  // den die KI anfassen darf.
  ed.innerHTML=(v.text||'')+(sig?('<div class="signatur"><br>'+sig+'</div>'):'');
  ed.focus();
  rsStart();
  bereich.scrollIntoView({behavior:'smooth',block:'start'});
}
function zitat(){
  const m=window._letzte||{};
  return '<p><br></p><p style="color:#888">'+t('----- Ursprüngliche Nachricht -----')+'<br>'+
    esc((m.from||'')+' · '+(m.date||'')).replace(/\n/g,'<br>')+'</p>'+
    '<blockquote class="zitat" style="border-left:3px solid #ccc;margin-left:0;padding-left:10px;color:#555">'+
    esc((m.body||'').slice(0,4000)).replace(/\n/g,'<br>')+'</blockquote>';
}
function antworten(){
  const m=window._letzte||{};
  const treffer=(m.from||'').match(/[\w.\-+]+@[\w.\-]+\.\w+/);
  const s=m.subject||'';
  oeffneEditor({an:treffer?treffer[0]:'',
    betreff:s.toLowerCase().startsWith('re:')?s:'Re: '+s, text:zitat()});
}
function weiterleiten(){
  const m=window._letzte||{};
  oeffneEditor({an:'',betreff:'Fwd: '+(m.subject||''),text:zitat()});
}
function neueMail(){
  if(!konto){alert(t('Erst ein Konto wählen'));return}
  mail=null;
  document.getElementById('lesen').innerHTML=ui('<h2>Neue Nachricht</h2><div id="editorbereich"></div>');
  oeffneEditor({});
}
async function signaturBearbeiten(){
  const box=document.getElementById('lesen');
  box.innerHTML=ui('<div class="hinweis">lade…</div>');
  const d=await hole('/api/signaturen');
  const gruppen=Object.entries(d.gruppen||{}).sort((a,b)=>b[1].konten.length-a[1].konten.length);
  let html=ui('<h2>Signaturen</h2>'+
    '<div class="hinweis" style="padding:0 0 12px">Eine Signatur gilt für alle Konten einer Gruppe — '+
    'die Gruppen ergeben sich aus dem Namensanfang (dekohuwelen-*, smartystech-* …).</div>');
  if(!gruppen.length){html+='<div class="hinweis">Keine Konten gefunden.</div>';box.innerHTML=html;return}
  html+='<div id="gruppenliste">';
  gruppen.forEach(([g,info])=>{
    const gesetzt=!!(info.html||'').trim();
    html+='<div class="siggruppe" onclick="signaturEdit(\''+esc(g)+'\')">'+
      '<div style="display:flex;justify-content:space-between;gap:10px">'+
        '<b>'+esc(g)+'</b>'+
        '<span style="font-size:12px;color:'+(gesetzt?'#5fd08a':'#ff7a7a')+'">'+
          (gesetzt?t('Signatur gesetzt'):t('keine Signatur'))+'</span>'+
      '</div>'+
      '<div style="font-size:12px;color:var(--muted);margin-top:2px">'+
        info.konten.length+t(info.konten.length===1?' Konto: ':' Konten: ')+esc(info.konten.join(', '))+'</div>'+
    '</div>';
  });
  html+='</div><div id="signaturDetail"></div>';
  box.innerHTML=html;
}
async function signaturEdit(gruppe){
  const d=await hole('/api/signaturen');
  const info=(d.gruppen||{})[gruppe]||{konten:[],html:''};
  const detail=document.getElementById('signaturDetail');
  detail.innerHTML=ui('<h2 style="margin-top:24px">Signatur: '+esc(gruppe)+'</h2>'+
    '<div class="hinweis" style="padding:0 0 10px">Gilt für: '+esc(info.konten.join(', '))+
    '. Feld leeren und speichern = keine Signatur für diese Gruppe.</div>'+
    '<div class="toolbar">'+
      '<button onmousedown="event.preventDefault();sigFmt(\'bold\')" title="Fett"><b>B</b></button>'+
      '<button onmousedown="event.preventDefault();sigFmt(\'italic\')" title="Kursiv"><i>I</i></button>'+
      '<button onmousedown="event.preventDefault();sigFmt(\'underline\')" title="Unterstrichen"><u>U</u></button>'+
      '<select onchange="sigFmtWert(\'fontSize\',this.value)"><option value="">Größe</option>'+
        '<option value="1">klein</option><option value="2">normal</option>'+
        '<option value="4">groß</option><option value="5">sehr groß</option></select>'+
      '<select onchange="sigFmtWert(\'fontName\',this.value)"><option value="">Schrift</option>'+
        '<option value="Arial">Arial</option><option value="Georgia">Georgia</option>'+
        '<option value="Courier New">Courier</option><option value="Verdana">Verdana</option></select>'+
      '<input type="color" value="#111111" onchange="sigFmtWert(\'foreColor\',this.value)" title="Schriftfarbe">'+
      '<input type="color" value="#ffff00" onchange="sigFmtWert(\'hiliteColor\',this.value)" title="Textmarker">'+
      '<button onmousedown="event.preventDefault();sigFmt(\'insertUnorderedList\')" title="Aufzählung">•</button>'+
      '<button onmousedown="event.preventDefault();sigFmt(\'removeFormat\')" title="Formatierung entfernen">×</button>'+
    '</div>'+
    '<div id="signaturEditor" contenteditable="true"></div>'+
    '<div class="senden-zeile">'+
      '<button onclick="signaturSpeichern(\''+esc(gruppe)+'\')">Speichern</button>'+
      '<button onclick="signaturVorschau()" style="background:#1c2740;color:var(--text);border:1px solid var(--rand)">Vorschau</button>'+
      '<span class="status" id="sigStatus"></span></div>'+
    '<div id="sigVorschau" style="display:none;margin-top:14px;padding:14px;background:#fff;color:#111;border-radius:5px"></div>');
  const ed=document.getElementById('signaturEditor');
  ed.innerHTML=info.html||(''+(
    '<p><b>Dein Name</b><br>deine-domain.de</p>'));
  ed.focus();
  detail.scrollIntoView({behavior:'smooth',block:'start'});
}
function sigFmt(b){document.getElementById('signaturEditor').focus();document.execCommand(b,false,null)}
function sigFmtWert(b,w){document.getElementById('signaturEditor').focus();document.execCommand(b,false,w)}
function signaturVorschau(){
  const v=document.getElementById('sigVorschau');
  v.innerHTML=document.getElementById('signaturEditor').innerHTML;
  v.style.display='block';
}
async function signaturSpeichern(gruppe){
  const st=document.getElementById('sigStatus');
  const html=document.getElementById('signaturEditor').innerHTML;
  st.className='status';st.textContent=t('speichere…');
  const r=await fetch('/api/signatur',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({gruppe:gruppe,html:html})});
  const d=await r.json();
  if(d.error){st.className='status fehler';st.textContent=t('Fehler: ')+d.error;return}
  signaturCache=null;
  st.className='status ok';st.textContent=t('Gespeichert — gilt für alle Konten dieser Gruppe.');
}
async function senden(){
  if(!konto)return;
  const st=document.getElementById('sendestatus'),bt=document.getElementById('sendenbtn');
  const an=document.getElementById('fAn').value.trim();
  const cc=document.getElementById('fCc').value.trim();
  const betreff=document.getElementById('fBetreff').value.trim();
  // Die Unterstreichungen der Rechtschreibpruefung sind Markierungen der
  // Oberflaeche, kein Text — sie duerfen nie in der Mail landen.
  rsEntfernen();
  const html=document.getElementById('editor').innerHTML;
  if(!an){st.className='status fehler';st.textContent=t('Empfänger fehlt');return}
  bt.disabled=true;st.className='status';st.textContent=t('sende…');
  try{
    const r=await fetch('/api/send',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({account:konto,an:an,cc:cc,betreff:betreff,html:html,
                           antwortAuf:mail,ordner:ordner})});
    const d=await r.json();
    if(d.error){st.className='status fehler';st.textContent=t('Fehler: ')+d.error;bt.disabled=false;return}
    st.className='status ok';st.textContent=t('Gesendet.');
    setTimeout(()=>{const b=document.getElementById('editorbereich');if(b)b.innerHTML=''},2500);
  }catch(e){st.className='status fehler';st.textContent=t('Fehler: ')+e;bt.disabled=false}
}
async function alsGelesen(){
  if(!mail)return;
  // Umschalten: Der Knopf soll gelesene Post ungelesen machen und umgekehrt.
  // Frueher wurde ohne "gelesen" gesendet; der Server konnte daraus keinen
  // Zielzustand ableiten und setzte faktisch immer nur "seen" (nie zurueck).
  const zeile=document.querySelector('.mail.aktiv');
  const jetztGelesen=!(zeile&&zeile.classList.contains('ungelesen'));
  const ziel=!jetztGelesen;
  const r=await fetch('/api/flag',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({account:konto,id:mail,mailbox:ordner,gelesen:ziel})});
  const d=await r.json().catch(()=>({}));
  if(d.error){alert(t('Fehler: ')+d.error);return}
  if(zeile){
    if(ziel)zeile.classList.remove('ungelesen');else zeile.classList.add('ungelesen');
  }
  ladeListe();
}
async function loeschen(){
  if(!mail)return;
  if(!confirm(t('Nachricht löschen?')))return;
  const r=await fetch('/api/delete',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({account:konto,id:mail,mailbox:ordner})});
  const d=await r.json();
  if(d.error){alert(t('Fehler: ')+d.error);return}
  document.getElementById('lesen').innerHTML=ui('<div class="hinweis">Gelöscht.</div>');
  ladeListe();
}
let suchTimer=null;
document.getElementById('suche').addEventListener('input',e=>{
  clearTimeout(suchTimer);
  const q=e.target.value.trim();
  suchTimer=setTimeout(async()=>{
    if(!konto)return;
    const box=document.getElementById('liste');
    box.querySelectorAll('.mail,.ladehinweis').forEach(m=>m.remove());
    if(!q){ladeListe();return}
    document.getElementById('listenkopf').textContent=konto+t(' · Suche');
    const d=await hole('/api/search?account='+encodeURIComponent(konto)+'&q='+encodeURIComponent(q));
    if(d.error){box.insertAdjacentHTML('beforeend',ui(
      '<div class="hinweis ladehinweis">Fehler: '+esc(d.error)+'</div>'));return}
    (d.envelopes||[]).forEach(x=>box.appendChild(mailZeile(x)));
    if(!(d.envelopes||[]).length)
      box.insertAdjacentHTML('beforeend',ui('<div class="hinweis ladehinweis">Nichts gefunden</div>'));
  },450);
});
gruppenLaden().then(()=>ladeKonten());

/* ---------------------------------------------------------------
   Mailinhalt darstellen. Zwei Faelle:

   * HTML-Mail: sandboxed iframe mit srcdoc. Skripte sind im HTML
     bereits entfernt (mime._entschaerfen), hier kommt die zweite
     Sperre: ohne allow-scripts laeuft nichts, ohne allow-same-origin
     kommt das Dokument nicht an die Oberflaeche. Links bleiben
     klickbar und oeffnen im Systembrowser (base target=_blank).
     Bilder sind per CSP gesperrt — ein geladenes Zaehlpixel verraet
     dem Absender sofort, dass und wann die Mail gelesen wurde.

   * Nur Text: <pre>, wie bisher.
   --------------------------------------------------------------- */
function mailansicht(d){
  if(d && d.body_html && d.body_html.length>60){
    return '<iframe class="mailhtml" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" '+
           'referrerpolicy="no-referrer" srcdoc="'+esc(docMitCsp(d.body_html, d.bilder_laden))+'">'+
           '</iframe>';
  }
  return '<pre class="body">'+esc((d&&d.body)||'')+'</pre>';
}

function docMitCsp(html, bilderLaden){
  // Bilder nur laden, wenn der Nutzer es in den Einstellungen erlaubt hat.
  // Sonst verraet ein Zaehlpixel dem Absender sofort, dass die Mail offen ist.
  const bildQuellen = bilderLaden ? "img-src data: https: http:;"
                                  : "img-src data:;";
  const kopf = '<meta http-equiv="Content-Security-Policy" content="' +
    "default-src 'none'; style-src 'unsafe-inline'; " + bildQuellen +
    ' font-src data: https:">' +
    '<base target="_blank">' +
    '<style>body{font-family:system-ui,-apple-system,sans-serif;font-size:14px;'+
    'line-height:1.55;color:#e8e8ea;background:transparent;margin:0;padding:2px;'+
    'word-wrap:break-word}a{color:#ffc94d}img{max-width:100%;height:auto}'+
    'table{max-width:100%;border-collapse:collapse;font-size:13px}'+
    'td,th{padding:3px 6px}blockquote{border-left:3px solid #444;margin:8px 0;'+
    'padding-left:10px;color:#aaa}</style>';
  if(/<head[^>]*>/i.test(html)){
    return html.replace(/<head([^>]*)>/i,'<head$1>'+kopf);
  }
  if(/<html[^>]*>/i.test(html)){
    return html.replace(/<html([^>]*)>/i,'<html$1><head>'+kopf+'</head>');
  }
  return kopf+html;
}

function mailhtmlHoehe(rahmen){
  // Bewusst KEINE automatische Hoehenanpassung: die Messung ueber
  // contentDocument war unzuverlaessig (3829 px fuer 269 Zeichen Text,
  // je nach Layout und Messzeitpunkt). Der Rahmen bekommt stattdessen eine
  // feste Hoehe und einen eigenen Scrollbalken — so verhalten sich
  // Mailprogramme auch, und sehr lange Newsletter bleiben bedienbar.
  rahmen.style.height = "";
}


/* ---- Uebersetzer ------------------------------------------------------ */
async function uebersetzen(){
  const box=document.getElementById('uebersetzung');
  if(!box)return;
  const m=window._letzte||{};
  const text=(m.body||'').trim();
  if(!text){
    box.innerHTML=ui('<div class="uebersetzung fehler">Kein Text zum Übersetzen gefunden.</div>');
    return;
  }
  box.innerHTML=ui('<div class="uebersetzung">übersetze…</div>');
  let d;
  try{
    const r=await fetch('/api/uebersetzen',{method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({text:text})});
    d=await r.json();
  }catch(e){
    box.innerHTML=ui('<div class="uebersetzung fehler">Der Dienst antwortet nicht.</div>');
    return;
  }
  if(d.error){
    box.innerHTML='<div class="uebersetzung fehler">'+esc(d.error)+'</div>';
    return;
  }
  box.innerHTML=ui('<div class="uebersetzung"><div class="ueberkopf">Übersetzung nach '+esc(d.ziel||'')+
    ' · '+esc(d.ki||'')+
    '<button class="ueberschliessen" onclick="uebersetzungSchliessen()">schließen</button>'+
    '</div>')+'<pre>'+esc(d.uebersetzt||'')+'</pre></div>';
}

function uebersetzungSchliessen(){
  const b=document.getElementById('uebersetzung');
  if(b)b.innerHTML='';
}

/* ------------------------------------------------------------- Anhänge */
function dateiGroesse(b){
  b=Number(b)||0;
  if(!b)return '';
  if(b<1024)return b+' B';
  if(b<1024*1024)return (b/1024).toFixed(0)+' KB';
  return (b/1048576).toFixed(1).replace('.',',')+' MB';
}

/* Vorschau im Fenster geht fuer PDF, Bilder und Text. Alles andere wird
   heruntergeladen — ein Word-Dokument kann der Browser nicht darstellen. */
function anhangArt(a){
  const mime=(a.mime||'').toLowerCase();
  const name=(a.name||'').toLowerCase();
  if(mime==='application/pdf'||name.endsWith('.pdf'))return 'pdf';
  if(mime.startsWith('image/')||/\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name))return 'bild';
  if(mime.startsWith('text/')||/\.(txt|csv|log|md)$/.test(name))return 'text';
  return 'sonst';
}

function anhangSymbol(art){
  return art==='pdf'?'\ud83d\udcc4':art==='bild'?'\ud83d\uddbc\ufe0f':
         art==='text'?'\ud83d\udcc3':'\ud83d\udcc1';
}

function anhangUrl(konto,id,ordner,teil,namen){
  return '/api/attachment?account='+encodeURIComponent(konto)+
    '&id='+encodeURIComponent(id)+'&mailbox='+encodeURIComponent(ordner)+
    (teil!==undefined&&teil!==null&&teil!==''?'&teil='+encodeURIComponent(teil):'')+
    (namen?'&vorschau=1':'');
}

function anhangListe(konto,id,ordner,liste,scanner){
  if(!liste.length)return '';
  const zeilen=liste.map(a=>{
    const art=anhangArt(a);
    const name=a.name||(t('Anhang'));
    const vorschau=(art!=='sonst');
    return '<div class="anhang">'+
      '<span class="anhang-symbol" aria-hidden="true">'+anhangSymbol(art)+'</span>'+
      '<span class="anhang-text"><span class="anhang-name">'+esc(name)+'</span>'+
        '<span class="anhang-groesse">'+esc(dateiGroesse(a.size))+'</span></span>'+
      (vorschau
        ? '<button type="button" class="anhang-knopf" '+
          'onclick="anhangVorschau(\''+esc(konto)+'\',\''+esc(id)+'\',\''+esc(ordner)+
          '\',\''+esc(a.id)+'\',\''+esc(name).replace(/'/g,'')+'\')">Vorschau</button>'
        : '')+
      '<a class="anhang-knopf" href="'+anhangUrl(konto,id,ordner,a.id,false)+'">Herunterladen</a>'+
    '</div>';
  }).join('');
  return '<div class="anhaenge"><b>'+t('Anhänge')+' ('+liste.length+')</b>'+zeilen+
    (scanner?'':'<div class="anhang-warnung">Kein Virenscanner installiert — '+
      'Anhänge werden beim Öffnen nicht geprüft.</div>')+'</div>';
}

/* Eigenes Vorschaufenster: laedt den Anhang einmal, zeigt den Pruefstand aus
   dem Kopf der Antwort und stellt die Daten als Blob dar. So laeuft jede
   Vorschau durch dieselbe Virenpruefung wie der Download — und ein Fund wird
   als Meldung gezeigt statt als leeres Fenster. */
async function anhangVorschau(konto,id,ordner,teil,name){
  const url=anhangUrl(konto,id,ordner,teil,true);
  let antwort;
  try{
    antwort=await fetch(url);
  }catch(e){zeigeHinweis('Anhang nicht abrufbar: '+e);return}
  if(!antwort.ok){
    let meldung='Anhang nicht abrufbar ('+antwort.status+')';
    try{const j=await antwort.json();if(j&&j.error)meldung=j.error}catch(e){}
    zeigeHinweis(meldung);return
  }
  const stand=(antwort.headers.get('X-Virenscan')||'').toLowerCase();
  const blob=await antwort.blob();
  const quelle=URL.createObjectURL(blob);
  const art=anhangArt({name:name});
  const rahmen=art==='pdf'
    ? '<iframe class="vorschau-rahmen" src="'+quelle+'" title="'+esc(name)+'"></iframe>'
    : '<img class="vorschau-bild" src="'+quelle+'" alt="'+esc(name)+'">';
  const hinweis=stand==='sauber'?'<span class="vorschau-scan gut">virengeprüft</span>'
    :stand==='infiziert'?'<span class="vorschau-scan schlecht">Fund gemeldet</span>'
    :'<span class="vorschau-scan offen">nicht geprüft</span>';
  const box=document.createElement('div');
  box.className='vorschau-overlay';
  box.innerHTML='<div class="vorschau-fenster" role="dialog" aria-label="'+esc(name)+'">'+
      '<div class="vorschau-kopf"><span class="vorschau-name">'+esc(name)+'</span>'+hinweis+
        '<a class="vorschau-knopf" href="'+url+'" target="_blank" rel="noopener">Im Browser öffnen</a>'+
        '<a class="vorschau-knopf" href="'+anhangUrl(konto,id,ordner,teil,false)+'">Herunterladen</a>'+
        '<button type="button" class="vorschau-schliessen" title="Schließen (Esc)">\u2715</button>'+
      '</div>'+rahmen+
    '</div>';
  const schliessen=()=>{
    box.remove();URL.revokeObjectURL(quelle);document.removeEventListener('keydown',taste);
  };
  const taste=ev=>{if(ev.key==='Escape')schliessen()};
  box.addEventListener('click',ev=>{if(ev.target===box)schliessen()});
  box.querySelector('.vorschau-schliessen').onclick=schliessen;
  document.addEventListener('keydown',taste);
  document.body.appendChild(box);
}

/* =========================================================================
   Rechtschreibpruefung und KI beim Verfassen
   -------------------------------------------------------------------------
   Gemaess wird im Server (Modul rechtschreibung.py): dort sitzen die
   Woerterbuecher, und ein Fund kommt mit seiner Position im Text zurueck.
   Die Oberflaeche unterstreicht den Fund im Editor und bietet darunter die
   Korrektur an — wie man es vom Textverarbeitung-Programm kennt.

   Signatur und Zitatrechte bleiben aussen vor: fremden Text korrigiert man
   nicht, und die eigene Signatur schreibt man nicht eben neu.

   Das eingebaute Webkit-Nachschlagezeichen ist absichtlich aus
   (spellcheck="false"): es wuerde nach eigenen, kaum beeinflussbaren
   Woerterbuechern ein zweites, anderes Bild von der Mail malen.
   ========================================================================= */
let rsEinstellung=null, rsTimer=null, rsGruppen=[], kiEinstellung=null, kiNeu='';

/* Editor-Inhalt als ebener Text, ohne Signatur und ohne Zitat.

   Rueckgabe {text, stuecke} mit stuecke=[{knoten, start}] genau in der
   Reihenfolge der Entstehung. Ueber diese Zuordnung bringen wir die
   Positionen aus dem Server zurueck in den Editor. */
function rsFlachtext(){
  const ed=document.getElementById('editor');
  if(!ed) return null;
  const stuecke=[]; let text='';
  const BLOCK={P:1,DIV:1,LI:1,UL:1,OL:1,TR:1,BLOCKQUOTE:1,PRE:1,
               H1:1,H2:1,H3:1,H4:1,TABLE:1,HR:1,DT:1,DD:1};
  const rand=()=>{ if(text && !/\n$/.test(text)) text+='\n'; };
  function geh(knoten){
    for(const kind of Array.from(knoten.childNodes)){
      if(kind.nodeType===3){
        if(!kind.nodeValue) continue;
        stuecke.push({knoten:kind, start:text.length});
        text+=kind.nodeValue;
      }else if(kind.nodeType===1){
        const k=kind.classList;
        if(k&&(k.contains('signatur')||k.contains('zitat'))) continue;
        if(kind.tagName==='STYLE'||kind.tagName==='SCRIPT') continue;
        if(kind.tagName==='BR'){ rand(); continue; }
        const block=BLOCK[kind.tagName];
        if(block) rand();
        geh(kind);
        if(block) rand();
      }
    }
  }
  geh(ed);
  return {text:text, stuecke:stuecke};
}

/* Markierungen wieder aufloesen — vor dem Senden und vor jeder neuen Pruefung. */
function rsEntfernen(){
  const ed=document.getElementById('editor'); if(!ed) return;
  ed.querySelectorAll('span.rs-falsch').forEach(s=>{
    while(s.firstChild) s.parentNode.insertBefore(s.firstChild,s);
    s.remove();
  });
  [ed].concat(Array.from(ed.querySelectorAll('*'))).forEach(e=>{try{e.normalize()}catch(x){}});
}

/* Cursorstand als Zahl im ebenen Text, damit das Markieren ihn nicht verliert. */
function rsCursor(){
  const aus=document.getSelection();
  if(!aus||!aus.rangeCount) return null;
  const r=aus.getRangeAt(0), f=rsFlachtext();
  if(!f) return null;
  const zahl=(knoten,offset)=>{
    for(const s of f.stuecke)
      if(s.knoten===knoten)
        return s.start+Math.min(offset,(knoten.nodeValue||'').length);
    return -1;
  };
  return {an:zahl(r.startContainer,r.startOffset), ende:zahl(r.endContainer,r.endOffset)};
}
function rsCursorSetzen(p){
  if(!p||p.an<0) return;
  const f=rsFlachtext(); if(!f||!f.stuecke.length) return;
  const stelle=pos=>{
    pos=Math.max(0,pos);
    for(const s of f.stuecke){
      const laenge=(s.knoten.nodeValue||'').length;
      if(pos<=s.start+laenge) return {knoten:s.knoten,offset:pos-s.start};
    }
    const l=f.stuecke[f.stuecke.length-1];
    return {knoten:l.knoten,offset:(l.knoten.nodeValue||'').length};
  };
  const a=stelle(p.an), b=stelle(p.ende<0?p.an:p.ende);
  try{
    const r=document.createRange();
    r.setStart(a.knoten,a.offset); r.setEnd(b.knoten,b.offset);
    const aus=document.getSelection(); aus.removeAllRanges(); aus.addRange(r);
  }catch(e){}
}

/* Fundstellen unterstreichen. Von hinten nach vorn, damit die Positionen der
   vorhergehenden Funde gueltig bleiben, waehrend der Baum geteilt wird. */
function rsMarkieren(treffer){
  rsEntfernen();
  const f=rsFlachtext(); if(!f) return;
  const cursor=rsCursor();
  (treffer||[]).slice().sort((x,y)=>y.offset-x.offset).forEach(t=>{
    const von=t.offset, bis=Math.min(f.text.length,von+Math.max(1,t.laenge));
    f.stuecke.forEach(s=>{
      const laenge=(s.knoten.nodeValue||'').length;
      const an=Math.max(von,s.start), ende=Math.min(bis,s.start+laenge);
      if(ende<=an) return;
      try{
        const r=document.createRange();
        r.setStart(s.knoten,an-s.start); r.setEnd(s.knoten,ende-s.start);
        const span=document.createElement('span');
        span.className='rs-falsch'+(t.art&&t.art!=='rechtschreibung'?' rs-grammatik':'');
        span.dataset.wort=s.knoten.nodeValue.slice(an-s.start,ende-s.start);
        span.title=t.meldung||'';
        r.surroundContents(span);
      }catch(e){}
    });
  });
  rsCursorSetzen(cursor);
}

/* Pruefung anlaufen. gruendlich=true zieht zusaetzlich LanguageTool bei —
   das kostet einen Weg nach aussen, wenn keine eigene Adresse eingetragen
   ist, und bleibt deshalb am Knopf, nicht am Tastenanschlag. */
async function rsPruefen(gruendlich){
  const ed=document.getElementById('editor'); if(!ed) return;
  const feld=document.getElementById('rsFeld');
  if(!rsEinstellung) rsEinstellung=await hole('/api/rechtschreibung').catch(()=>null);
  if(!rsEinstellung){
    if(feld) feld.innerHTML=ui('<div class="rs-zeile rs-fehler">Die Pruefung ist nicht erreichbar.</div>');
    return;
  }
  let art=rsEinstellung.modus||'buch';
  // „beide" heisst: das Woerterbuch laeuft bei jedem Tipp mit, LanguageTool
  // erst auf den Knopfdruck „gruendlich pruefen" — sonst wuerde bei jedem
  // Halbsatz Text uebers Netz geschickt.
  if(art==='beide' && !gruendlich) art='buch';
  if(gruendlich && art==='buch') art='beide';
  if(art==='aus'){
    rsMarkieren([]);
    if(feld) feld.innerHTML=ui('<div class="rs-zeile">Die Rechtschreibpruefung ist '+
      'abgeschaltet — unter Einstellungen kann sie wieder angegangen werden.</div>');
    return;
  }
  if(!rsEinstellung.bereit){
    rsMarkieren([]);
    if(feld) feld.innerHTML=ui('<div class="rs-zeile rs-warn">'+esc(rsEinstellung.hinweis||
      'Kein Woerterbuch gefunden.')+'</div>');
    return;
  }
  const f=rsFlachtext();
  if(!f||!f.text.trim()){ rsMarkieren([]); if(feld) feld.innerHTML=''; return; }
  if(feld) feld.innerHTML=ui('<div class="rs-zeile rs-wartend">'+
    (gruendlich?t('gründlich prüfen')+'…':t('prüfe…'))+'</div>');
  let d;
  try{
    const r=await fetch('/api/rechtschreibung',{method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({text:f.text,modus:art})});
    d=await r.json();
  }catch(e){
    if(feld) feld.innerHTML='<div class="rs-zeile rs-fehler">'+esc(t('Fehler: ')+e)+'</div>';
    return;
  }
  if(d.error){ rsMarkieren([]); if(feld) feld.innerHTML='<div class="rs-zeile rs-fehler">'+esc(d.error)+'</div>'; return; }
  rsMarkieren(d.treffer||[]);
  rsFeldZeigen(d);
}

/* Die Fundstellen unter dem Editor, eins nach dem andern, mit Vorschlaegen. */
function rsFeldZeigen(d){
  const feld=document.getElementById('rsFeld'); if(!feld) return;
  if(!d){ feld.innerHTML=''; rsGruppen=[]; return; }
  const warn=(d.warnungen||[]).map(w=>
    '<div class="rs-zeile rs-warn">'+esc(w)+'</div>').join('');
  const treffer=d.treffer||[];
  if(!treffer.length){
    rsGruppen=[];
    feld.innerHTML=warn+ui('<div class="rs-zeile rs-ok">Nichts gefunden'+
      (d.geprueft?(' — '+d.geprueft+' Wörter geprüft'):'')+'.</div>');
    return;
  }
  // Dasselbe Wort mehrfach in der Mail ergibt eine Zeile mit Zahl.
  const gruppen=[], index={};
  treffer.forEach(t=>{
    const schluessel=(t.wort||'')+'|'+(t.art||'');
    if(index[schluessel]===undefined){
      index[schluessel]=gruppen.length;
      gruppen.push({wort:t.wort,art:t.art,meldung:t.meldung||'',
                    vorschlaege:(t.vorschlaege||[]).slice(),anzahl:1});
    }else{
      const g=gruppen[index[schluessel]]; g.anzahl++;
      (t.vorschlaege||[]).forEach(v=>{if(g.vorschlaege.indexOf(v)<0)g.vorschlaege.push(v)});
    }
  });
  rsGruppen=gruppen;
  let html=warn+'<div class="rs-kopf">'+ui('<b>'+gruppen.length+
    (gruppen.length===1?' Fundstelle':' Fundstellen')+'</b>')+
    '<span class="rs-werkzeug">'+esc(d.werkzeug||'')+'</span>'+
    '<span class="ts-kiel"></span>'+
    '<button onclick="rsPruefen(true)" title="'+t('auch Grammatik und Zeichensetzung prüfen')+
      '">'+t('gründlich prüfen')+'</button>'+    '<button onclick="rsFeldZeigen(null)">'+t('schließen')+'</button></div>';
  gruppen.forEach((g,i)=>{
    const versuche=g.vorschlaege.slice(0,5).map((v,j)=>
      '<button class="rs-vorschlag" onmousedown="event.preventDefault();rsErsetzen('+
        i+','+j+')">'+esc(v)+'</button>').join('');
    html+='<div class="rs-zeile rs-fund">'+
      '<span class="rs-wort">'+esc(g.wort)+'</span>'+
      (g.anzahl>1?'<span class="rs-anzahl">'+g.anzahl+'&times;</span>':'')+
      '<span class="rs-meldung">'+esc(g.meldung)+'</span>'+      '<span class="rs-tun">'+(versuche||'<span class="rs-keine">'+t('kein Vorschlag')+'</span>')+        '<button class="rs-lernen" onmousedown="event.preventDefault();rsLernen('+i+
        ')" title="'+t('Wort künftig nicht mehr melden')+'">'+t('lernen')+'</button>'+      '</span></div>';
  });
  feld.innerHTML=ui(html);
}

/* Korrektur uebernehmen: alle Funde dieses Wortes, dann neu pruefen. */
function rsErsetzen(i,j){
  const g=rsGruppen[i]; if(!g) return;
  const neu=(g.vorschlaege||[])[j]; if(!neu) return;
  const ed=document.getElementById('editor'); if(!ed) return;
  let n=0;
  ed.querySelectorAll('span.rs-falsch').forEach(s=>{
    if(s.dataset.wort!==g.wort) return;
    s.textContent=neu;
    while(s.firstChild) s.parentNode.insertBefore(s.firstChild,s);
    s.remove(); n++;
  });
  if(n) rsPruefen(false);
  else zeigeHinweis(t('Wort nicht mehr gefunden'));
}

/* Ein Wort freigeben: Eigennamen, Kunden, Produkte. Kommt in die
   eigene Liste neben der himalaya-Einstellung. */
async function rsLernen(i){
  const g=rsGruppen[i]; if(!g) return;
  const r=await fetch('/api/rechtschreibung/lernen',{method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({wort:g.wort})}).catch(()=>null);
  if(!r) return zeigeHinweis(t('Fehler: Speichern nicht möglich'));
  const d=await r.json();
  if(d.error) return zeigeHinweis(t('Fehler: ')+d.error);
  rsEinstellung=null;                 // Zahl der gelernten Woerter neu holen
  rsPruefen(false);
}

/* Beim Tipfen: erst eine Weile warten, dann das Woerterbuch fragen. */
function rsStart(){
  const ed=document.getElementById('editor'); if(!ed) return;
  ed.addEventListener('input',()=>{
    clearTimeout(rsTimer);
    rsTimer=setTimeout(()=>rsPruefen(false),1200);
  });
  ed.addEventListener('blur',()=>{clearTimeout(rsTimer);rsPruefen(false)});
}

/* -------------------------------------------------------------- KI */
async function kiLaden(){
  if(!kiEinstellung) kiEinstellung=await hole('/api/ki').catch(()=>null);
  return kiEinstellung;
}

function kiFeldSchliessen(){
  const feld=document.getElementById('kiFeld');
  if(feld){feld.style.display='none';feld.innerHTML='';}
  kiNeu='';
}

async function kiFeldOeffnen(){
  const feld=document.getElementById('kiFeld'); if(!feld) return;
  if(feld.style.display!=='none'&&feld.dataset.offen==='1') return kiFeldSchliessen();
  const d=await kiLaden();
  feld.style.display='block'; feld.dataset.offen='1';
  if(!d){ feld.innerHTML=ui('<div class="rs-zeile rs-fehler">Die KI-Einstellung ist nicht erreichbar.</div>'); return; }
  const stile=(d.stile||[]).map(s=>
    '<button class="ki-stil" onmousedown="event.preventDefault();kiUmformen(\''+s.id+
    '\')">'+esc(s.name)+'</button>').join('');
  const fuss=d.ohne_ki
    ? ui('<div class="rs-zeile">Es ist keine KI gewählt — Unter Einstellungen kann eines '+
         'der lokalen Modelle oder ein Dienst wie Claude, ChatGPT oder Gemini eingetragen '+
         'werden. Ohne KI arbeitet nur die Rechtschreibprüfung.</div>'+
         '<div class="rs-tun"><button onclick="verbindungEditor()">'+t('Einstellungen öffnen')+
         '</button></div>')
    : (d.bereit
        ? '<div class="rs-kopf"><b>'+esc(d.name)+'</b>'+
          '<span class="rs-werkzeug">'+esc(d.modell||'')+'</span></div>'+stile+          '<input id="kiZusatz" placeholder="'+t('Zusatz, z.B. „bitte kürzer und ohne Fachwörter“')+'">'+          '<div class="rs-tun"><button onclick="kiUmformen(null)">'+t('umformulieren')+'</button>'+          '<button onclick="kiFeldSchliessen()">'+t('schließen')+'</button>'+          '<span class="status" id="kiStatus"></span></div>'
        : ui('<div class="rs-zeile rs-warn">Gewählt ist: '+esc(d.name)+'. Fehlt noch ')+
          (d.schluessel_noetig?ui(' ein API-Schlüssel')+
            (d.schluessel_kurz?ui(' ('+esc(d.schluessel_kurz)+')'):ui('')):ui(' die Adresse oder das Modell'))+          ui('.</div><div class="rs-tun"><button onclick="verbindungEditor()">'+
            t('Einstellungen öffnen')+'</button></div>'));
  feld.innerHTML=ui(fuss);
}

async function kiUmformen(stil){
  const feld=document.getElementById('kiFeld'); if(!feld) return;
  const status=document.getElementById('kiStatus');
  const d=await kiLaden();
  if(!d||!d.bereit){ return kiFeldOeffnen(); }
  const f=rsFlachtext();
  if(!f||!f.text.trim()){ if(status) status.textContent=t('Es steht nichts im Text.'); return; }
  if(status){status.className='status';status.textContent=t('die KI schreibt…');}
  let antwort;
  try{
    const r=await fetch('/api/ki/umformen',{method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({text:f.text,stil:stil||d.stil,
                           zusatz:(document.getElementById('kiZusatz')||{}).value||''})});
    antwort=await r.json();
  }catch(e){
    if(status){status.className='status fehler';status.textContent=t('Fehler: ')+e;}
    return;
  }
  if(antwort.error){
    if(status){status.className='status fehler';status.textContent=antwort.error;}
    return;
  }
  kiVorschau(f.text, antwort.text||'');
}

/* Vorher / nachher nebeneinander. Uebernommen wird erst auf Knopfdruck:
   ein Modell, das man nicht erst gelesen hat, soll nicht in der Mail stehen. */
function kiVorschau(alt,newText){
  const feld=document.getElementById('kiFeld'); if(!feld) return;
  kiNeu=newText;
  const absaetze=s=>s.split(/\n{2,}/).map(x=>esc(x).replace(/\n/g,'<br>')).join('<br><br>');
  feld.innerHTML=ui('<div class="rs-kopf"><b>Neuer Text</b><span class="rs-werkzeug">'+
      t('erst lesen, dann übernehmen')+'</span></div>'+    '<div class="ki-vergleich"><div class="ki-alt">'+absaetze(alt)+'</div>'+    '<div class="ki-neu">'+absaetze(newText)+'</div></div>'+    '<div class="rs-tun"><button onclick="kiUebernehmen()">'+t('Übernehmen')+'</button>'+    '<button onclick="kiFeldSchliessen()">'+t('Verwerfen')+'</button>'+    '<button onclick="kiUmformen(null)">'+t('nochmal')+'</button></div>');
}

function kiUebernehmen(){
  const ed=document.getElementById('editor'); if(!ed||!kiNeu) return;
  // Signatur und Zitat bleiben stehen, der eigene Text wird ausgetauscht.
  const halte=Array.from(ed.children).filter(k=>
    k.classList&&(k.classList.contains('signatur')||k.classList.contains('zitat')));
  const tmp=document.createElement('div');
  tmp.innerHTML=kiNeu.split(/\n{2,}/).map(x=>
    '<p>'+esc(x).replace(/\n/g,'<br>')+'</p>').join('');
  ed.innerHTML='';
  while(tmp.firstChild) ed.appendChild(tmp.firstChild);
  halte.forEach(k=>ed.appendChild(k));
  kiNeu='';
  kiFeldSchliessen();
  rsPruefen(false);
}
