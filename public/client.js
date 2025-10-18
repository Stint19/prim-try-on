(async function(){
    const qs = s => document.querySelector(s);
    let categories = [];
    let models = [];
    let currentModel = null;
    let alignedClothes = []; 
    let selected = new Map(); 
    let canvasScale = 1;
    let modelW = 0, modelH = 0;
  
    async function api(path) {
      const res = await fetch(path);
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    }
  
    function zIndexFor(cloth) {
      const cat = categories.find(c => c.key === cloth.categoryKey);
      const base = cat ? cat.order * 100 : 100;
      const off = cloth.zIndexOffset || 0;
      // модель будет на z=10; одежда — выше
      return base + off;
    }
  
    function renderModelSelect() {
      const sel = qs('#modelSelect');
      sel.innerHTML = models.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
      if (!currentModel && models[0]) currentModel = models[0];
      if (currentModel) sel.value = currentModel.id;
      sel.onchange = async () => {
        currentModel = models.find(m => m.id === sel.value);
        selected.clear();
        await loadAligned();
        await buildCanvas();
        renderCatalog();
      };
    }
  
    function renderFilters() {
      const box = qs('#filters');
      box.innerHTML = '';
      const all = document.createElement('span');
      all.className = 'badge active';
      all.textContent = 'Все';
      all.onclick = () => {
        qsa('#filters .badge').forEach(b=>b.classList.remove('active'));
        all.classList.add('active');
        renderCatalog();
      };
      box.appendChild(all);
  
      categories.forEach(c => {
        const b = document.createElement('span');
        b.className = 'badge';
        b.textContent = c.name;
        b.dataset.key = c.key;
        b.onclick = () => {
          qsa('#filters .badge').forEach(x=>x.classList.remove('active'));
          b.classList.add('active');
          renderCatalog(c.key);
        };
        box.appendChild(b);
      });
    }
  
    function qsa(s) { return Array.from(document.querySelectorAll(s)); }
  
    async function loadAligned() {
      if (!currentModel) { alignedClothes = []; return; }
      alignedClothes = await api('/api/clothes-aligned?modelId=' + encodeURIComponent(currentModel.id));
    }
  
    function renderCatalog(filterKey = '') {
      const cat = qs('#catalog');
      cat.innerHTML = '';
      const list = alignedClothes
        .filter(c => !filterKey || c.categoryKey === filterKey)
        .sort((a,b) => zIndexFor(a) - zIndexFor(b));
  
      if (list.length === 0) {
        cat.innerHTML = '<div class="item"><div>Нет вещей для этой модели в выбранном фильтре</div></div>';
        return;
      }
  
      list.forEach(c => {
        const div = document.createElement('div');
        div.className = 'item' + (selected.has(c.id) ? ' selected' : '');
        div.innerHTML = `
          <img class="thumb" src="${c.imagePath}" alt="">
          <div>
            <div><strong>${c.name}</strong></div>
            <div class="meta">${(categories.find(x=>x.key===c.categoryKey)||{}).name || c.categoryKey}</div>
          </div>
        `;
        div.onclick = () => toggleSelect(c);
        cat.appendChild(div);
      });
    }
  
    function enforceConflicts(addCloth) {
      const cat = categories.find(x => x.key === addCloth.categoryKey);
      const isSingle = cat ? !!cat.single : true;
  
      
      if (addCloth.categoryKey === 'dress') {
        
        for (const [id, item] of selected.entries()) {
          if (item.categoryKey === 'top' || item.categoryKey === 'bottoms') selected.delete(id);
        }
      }
      if (addCloth.categoryKey === 'top' || addCloth.categoryKey === 'bottoms') {
       
        for (const [id, item] of selected.entries()) {
          if (item.categoryKey === 'dress') selected.delete(id);
        }
      }
  
      if (isSingle) {
      
        for (const [id, item] of selected.entries()) {
          if (item.categoryKey === addCloth.categoryKey) selected.delete(id);
        }
      }
    }
  
    function toggleSelect(c) {
      if (selected.has(c.id)) {
        selected.delete(c.id);
      } else {
        enforceConflicts(c);
        selected.set(c.id, c);
      }
      renderCatalog();
      renderSelection();
    }
  
    async function buildCanvas() {
      const canvas = qs('#canvas');
      canvas.innerHTML = '';
      if (!currentModel) return;
   
      const imgModel = new Image();
      imgModel.src = currentModel.imagePath;
      await imgModel.decode();
      modelW = imgModel.naturalWidth;
      modelH = imgModel.naturalHeight;
  
      
      const maxW = 900, maxH = 900;
      const s1 = modelW > maxW ? maxW / modelW : 1;
      const s2 = modelH > maxH ? maxH / modelH : 1;
      canvasScale = Math.min(s1, s2);
  
      canvas.style.width = modelW + 'px';
      canvas.style.height = modelH + 'px';
      canvas.style.transform = `scale(${canvasScale})`;
  
      imgModel.id = 'modelImg';
      imgModel.style.width = modelW + 'px';
      imgModel.style.height = modelH + 'px';
      imgModel.style.zIndex = 10;
      canvas.appendChild(imgModel);
  
   
      renderSelection();
    }
  
    function renderSelection() {
      const canvas = qs('#canvas');
     
      qsa('#canvas .clothLayer').forEach(el => el.remove());
  
      const items = Array.from(selected.values())
        .sort((a,b) => zIndexFor(a) - zIndexFor(b));
  
      items.forEach(it => {
        const layer = document.createElement('img');
        layer.src = it.imagePath;
        layer.className = 'clothLayer';
        layer.style.zIndex = zIndexFor(it);
       
        const a = it.alignment; 
        layer.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${a.rotation}deg) scale(${a.scale})`;
        layer.style.width = 'auto'; 
        layer.style.left = '0px';
        layer.style.top = '0px';
        canvas.appendChild(layer);
      });
    }
  
    qs('#btnClear').onclick = () => {
      selected.clear();
      renderCatalog();
      renderSelection();
    };
  
   
    categories = await api('/api/categories');
    models = await api('/api/models');
    renderModelSelect();
    renderFilters();
    if (models.length) {
      await loadAligned();
      await buildCanvas();
      renderCatalog();
    } else {
      qs('#catalog').innerHTML = '<div class="item">Сначала добавьте модель в админке</div>';
    }
  })();