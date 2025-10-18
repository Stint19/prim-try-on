(async function(){
    const qs = s => document.querySelector(s);
    const qsa = s => Array.from(document.querySelectorAll(s));
  
    const state = {
      categories: [],
      models: [],
      clothes: [],
      selectedModelId: null,
      selectedClothId: null,
      alignment: null,
      
      modelImg: null,
      clothImg: null,
      modelW: 0,
      modelH: 0,
      clothW: 0,
      clothH: 0,
      displayScale: 1
    };
  
    async function api(path, opts) {
      const res = await fetch(path, opts);
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    }
  
    async function loadAll() {
      state.categories = await api('/api/categories');
      state.models = await api('/api/models');
      state.clothes = await api('/api/clothes');
      renderModels();
      renderClothes();
      renderCategorySelects();
      renderEditorModelSelect();
      renderClothesToAlign();
    }
  
    function renderCategorySelects() {
      const sel = qs('#categorySelect');
      sel.innerHTML = state.categories.map(c => `<option value="${c.key}">${c.name}</option>`).join('');
      const f = qs('#filterCategory');
      f.innerHTML = `<option value="">Все</option>` + state.categories.map(c => `<option value="${c.key}">${c.name}</option>`).join('');
      f.onchange = () => renderClothesToAlign();
    }
  
    function renderModels() {
      const wrap = qs('#models-list');
      wrap.innerHTML = '';
      state.models.forEach(m => {
        const div = document.createElement('div');
        div.className = 'badge';
        div.innerHTML = `<div><strong>${m.name}</strong></div><div class="small">${m.imagePath}</div>`;
        wrap.appendChild(div);
      });
    }
  
    function renderClothes() {
      const wrap = qs('#clothes-list');
      wrap.innerHTML = '';
      state.clothes.forEach(c => {
        const div = document.createElement('div');
        div.className = 'badge';
        const cat = state.categories.find(x => x.key === c.categoryKey);
        div.innerHTML = `<div><strong>${c.name}</strong></div><div class="small">${cat?cat.name:c.categoryKey} | zOffset ${c.zIndexOffset||0}</div>`;
        wrap.appendChild(div);
      });
    }
  
    function renderEditorModelSelect() {
      const sel = qs('#editorModel');
      sel.innerHTML = state.models.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
      if (!state.selectedModelId && state.models[0]) state.selectedModelId = state.models[0].id;
      if (state.selectedModelId) sel.value = state.selectedModelId;
      sel.onchange = () => {
        state.selectedModelId = sel.value;
        state.selectedClothId = null;
        renderClothesToAlign();
        clearEditorCanvas();
      };
    }
  
    function isAligned(clothId) {
      
      return false;
    }
  
    async function renderClothesToAlign() {
      const wrap = qs('#clothesToAlign');
      wrap.innerHTML = '';
      if (!state.selectedModelId) {
        wrap.innerHTML = '<div class="small">Сначала загрузите и выберите модель</div>';
        return;
      }
      const filterKey = qs('#filterCategory').value || '';
      
      const alignedList = await api('/api/clothes-aligned?modelId=' + encodeURIComponent(state.selectedModelId));
      const alignedSet = new Set(alignedList.map(x => x.id));
  
      state.clothes
        .filter(c => !filterKey || c.categoryKey === filterKey)
        .forEach(c => {
          const div = document.createElement('div');
          div.className = 'item' + (alignedSet.has(c.id) ? ' aligned' : '');
          div.innerHTML = `
            <div><strong>${c.name}</strong></div>
            <div class="meta">${(state.categories.find(x=>x.key===c.categoryKey)||{}).name || c.categoryKey}</div>
          `;
          div.onclick = () => {
            state.selectedClothId = c.id;
            openEditorFor(state.selectedModelId, c.id);
          };
          wrap.appendChild(div);
        });
    }
  
    // Upload handlers
    qs('#form-model').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      qs('#status-model').textContent = 'Загрузка...';
      try {
        await api('/api/models', { method: 'POST', body: fd });
        qs('#status-model').textContent = 'Готово';
        e.target.reset();
        await loadAll();
      } catch (err) {
        qs('#status-model').textContent = 'Ошибка';
        alert(err);
      }
    });
  
    qs('#form-clothes').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      qs('#status-clothes').textContent = 'Загрузка...';
      try {
        await api('/api/clothes', { method: 'POST', body: fd });
        qs('#status-clothes').textContent = 'Готово';
        e.target.reset();
        await loadAll();
      } catch (err) {
        qs('#status-clothes').textContent = 'Ошибка';
        alert(err);
      }
    });
  
    function clearEditorCanvas() {
      const canvas = qs('#canvas');
      canvas.innerHTML = '';
      qs('#btnSave').disabled = true;
      qs('#btnReset').disabled = true;
      qs('#btnDelete').disabled = true;
      qs('#status-editor').textContent = '';
    }
  
    async function openEditorFor(modelId, clothId) {
      clearEditorCanvas();
  
      const model = state.models.find(m => m.id === modelId);
      const cloth = state.clothes.find(c => c.id === clothId);
      if (!model || !cloth) return;
  
      const canvas = qs('#canvas');
  
     
      const modelImg = new Image();
      modelImg.src = model.imagePath;
      await modelImg.decode();
  
      const clothImg = new Image();
      clothImg.src = cloth.imagePath;
      await clothImg.decode();
  
      state.modelW = modelImg.naturalWidth;
      state.modelH = modelImg.naturalHeight;
      state.clothW = clothImg.naturalWidth;
      state.clothH = clothImg.naturalHeight;
  
      
      const maxW = 900, maxH = 900;
      const s1 = state.modelW > maxW ? maxW / state.modelW : 1;
      const s2 = state.modelH > maxH ? maxH / state.modelH : 1;
      state.displayScale = Math.min(s1, s2);
  
     
      canvas.style.width = state.modelW + 'px';
      canvas.style.height = state.modelH + 'px';
      canvas.style.transform = `scale(${state.displayScale})`;
  
      modelImg.id = 'modelImg';
      modelImg.style.width = state.modelW + 'px';
      modelImg.style.height = state.modelH + 'px';
  
      clothImg.id = 'clothImg';
      clothImg.style.width = state.clothW + 'px';
      clothImg.style.height = 'auto';
  
      canvas.appendChild(modelImg);
      canvas.appendChild(clothImg);

      [modelImg, clothImg].forEach(img => {
        img.draggable = false;
        img.addEventListener('dragstart', e => e.preventDefault());
        img.addEventListener('pointerdown', e => e.preventDefault());
      });
      const canvasEl = document.getElementById('canvas');
      canvasEl.addEventListener('dragstart', e => e.preventDefault());
      
      state.modelImg = modelImg;
      state.clothImg = clothImg;
  
     
      const alignment = await api(`/api/alignment?modelId=${encodeURIComponent(modelId)}&clothingId=${encodeURIComponent(clothId)}`);
      if (alignment) {
        state.alignment = alignment;
      } else {
        state.alignment = {
          id: null, modelId, clothingId: clothId,
          x: Math.round(state.modelW / 2),
          y: Math.round(state.modelH / 2),
          scale: 1,
          rotation: 0
        };
      }
  
     
      qs('#btnSave').disabled = false;
      qs('#btnReset').disabled = false;
      qs('#btnDelete').disabled = !alignment;
  
     
      const ctrlX = qs('#ctrlX');
      const ctrlY = qs('#ctrlY');
      const ctrlScale = qs('#ctrlScale');
      const ctrlRotation = qs('#ctrlRotation');
      ctrlX.value = state.alignment.x;
      ctrlY.value = state.alignment.y;
      ctrlScale.value = state.alignment.scale;
      ctrlRotation.value = state.alignment.rotation;
  
      function renderCloth() {
        const a = state.alignment;
        clothImg.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${a.rotation}deg) scale(${a.scale})`;
       
      }
      renderCloth();
  
      function updateFromInputs() {
        state.alignment.x = Number(ctrlX.value) || 0;
        state.alignment.y = Number(ctrlY.value) || 0;
        state.alignment.scale = Math.max(0.01, Number(ctrlScale.value) || 1);
        state.alignment.rotation = Number(ctrlRotation.value) || 0;
        renderCloth();
      }
  
      ctrlX.oninput = updateFromInputs;
      ctrlY.oninput = updateFromInputs;
      ctrlScale.oninput = updateFromInputs;
      ctrlRotation.oninput = updateFromInputs;
  
     
      let dragging = false;
      let start = { x:0, y:0, ax:0, ay:0 };
      clothImg.addEventListener('pointerdown', (e) => {
        dragging = true;
        clothImg.setPointerCapture(e.pointerId);
        clothImg.classList.add('dragging');
        start.x = e.clientX;
        start.y = e.clientY;
        start.ax = state.alignment.x;
        start.ay = state.alignment.y;
      });
      clothImg.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = (e.clientX - start.x) / state.displayScale;
        const dy = (e.clientY - start.y) / state.displayScale;
        state.alignment.x = Math.round(start.ax + dx);
        state.alignment.y = Math.round(start.ay + dy);
        ctrlX.value = state.alignment.x;
        ctrlY.value = state.alignment.y;
        renderCloth();
      });
      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        clothImg.classList.remove('dragging');
        try { clothImg.releasePointerCapture(e.pointerId); } catch {}
      };
      clothImg.addEventListener('pointerup', endDrag);
      clothImg.addEventListener('pointercancel', endDrag);
      clothImg.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (e.shiftKey) {
         
          state.alignment.rotation = Math.round(state.alignment.rotation + (e.deltaY > 0 ? 1 : -1) * 2);
          ctrlRotation.value = state.alignment.rotation;
        } else {
         
          const delta = e.deltaY > 0 ? -0.05 : 0.05;
          state.alignment.scale = Math.max(0.01, +(state.alignment.scale + delta).toFixed(3));
          ctrlScale.value = state.alignment.scale;
        }
        renderCloth();
      }, { passive: false });
  
      qs('#btnSave').onclick = async () => {
        try {
          const body = JSON.stringify({
            modelId: modelId,
            clothingId: clothId,
            x: state.alignment.x,
            y: state.alignment.y,
            scale: state.alignment.scale,
            rotation: state.alignment.rotation
          });
          const res = await api('/api/alignment', { method:'POST', headers: {'Content-Type':'application/json'}, body });
          qs('#status-editor').textContent = 'Сохранено';
          qs('#btnDelete').disabled = false;
          renderClothesToAlign();
          setTimeout(()=> qs('#status-editor').textContent = '', 1500);
        } catch(err) {
          alert(err);
        }
      };
  
      qs('#btnReset').onclick = () => {
        state.alignment.x = Math.round(state.modelW / 2);
        state.alignment.y = Math.round(state.modelH / 2);
        state.alignment.scale = 1;
        state.alignment.rotation = 0;
        ctrlX.value = state.alignment.x;
        ctrlY.value = state.alignment.y;
        ctrlScale.value = state.alignment.scale;
        ctrlRotation.value = state.alignment.rotation;
        renderCloth();
      };
  
      qs('#btnDelete').onclick = async () => {
        if (!confirm('Удалить совмещение для этой вещи и модели?')) return;
        try {
          const params = new URLSearchParams({ modelId, clothingId: clothId }).toString();
          await fetch('/api/alignment?' + params, { method: 'DELETE' });
          qs('#status-editor').textContent = 'Удалено';
          qs('#btnDelete').disabled = true;
          renderClothesToAlign();
          setTimeout(()=> qs('#status-editor').textContent = '', 1500);
        } catch (err) {
          alert(err);
        }
      };
    }
  
    await loadAll();
  })();