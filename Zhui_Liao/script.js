// 全局变量
let notes = [];
let currentNoteId = null;
let uploadedImages = [];

// 初始化应用
function initApp() {
    loadNotes();
    renderNotes();
    setupEventListeners();
}

// 从localStorage加载日记数据
function loadNotes() {
    const savedNotes = localStorage.getItem('diaryNotes');
    if (savedNotes) {
        notes = JSON.parse(savedNotes);
    }
}

// 保存日记数据到localStorage
function saveNotes() {
    localStorage.setItem('diaryNotes', JSON.stringify(notes));
}

// 渲染日记列表
function renderNotes() {
    const notesContainer = document.getElementById('notes-container');
    notesContainer.innerHTML = '';
    
    notes.forEach(note => {
        const noteCard = createNoteCard(note);
        notesContainer.appendChild(noteCard);
    });
}

// 创建日记卡片
function createNoteCard(note) {
    const card = document.createElement('div');
    card.className = 'note-card';
    card.draggable = true;
    card.dataset.id = note.id;
    
    // 生成预览内容（去除HTML标签）
    const previewContent = note.content.replace(/<[^>]*>/g, '').substring(0, 100) + (note.content.length > 100 ? '...' : '');
    
    card.innerHTML = `
        <div class="note-actions">
            <button class="action-btn edit-btn" title="编辑"><i class="fas fa-edit"></i></button>
            <button class="action-btn delete-btn" title="删除"><i class="fas fa-trash"></i></button>
            <button class="action-btn view-btn" title="查看"><i class="fas fa-search-plus"></i></button>
        </div>
        <h3 class="note-title">${note.title}</h3>
        <p class="note-date">${formatDate(note.date)}</p>
        <div class="note-preview">${previewContent}</div>
        ${note.images && note.images.length > 0 ? `<img src="${note.images[0]}" alt="日记图片" class="note-image">` : ''}
    `;
    
    // 添加拖拽事件
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragover', handleDragOver);
    card.addEventListener('drop', handleDrop);
    
    // 添加按钮事件
    card.querySelector('.edit-btn').addEventListener('click', () => editNote(note.id));
    card.querySelector('.delete-btn').addEventListener('click', () => deleteNote(note.id));
    card.querySelector('.view-btn').addEventListener('click', () => viewNote(note.id));
    
    return card;
}

// 格式化日期
function formatDate(dateString) {
    const date = new Date(dateString);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// 设置事件监听器
function setupEventListeners() {
    // 新建日记按钮
    document.getElementById('add-note-btn').addEventListener('click', addNewNote);
    
    // 关闭编辑器按钮
    document.getElementById('close-editor-btn').addEventListener('click', closeEditor);
    
    // 保存日记按钮
    document.getElementById('save-note-btn').addEventListener('click', saveNote);
    
    // 富文本编辑器工具栏按钮
    document.querySelectorAll('.toolbar-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.dataset.action;
            document.execCommand(action, false, null);
        });
    });
    
    // 图片上传处理
    const imageUpload = document.getElementById('image-upload');
    const fileInput = document.getElementById('note-image');
    
    // 点击上传
    imageUpload.addEventListener('click', () => {
        fileInput.click();
    });
    
    // 文件选择
    fileInput.addEventListener('change', handleFileSelect);
    
    // 拖拽上传
    imageUpload.addEventListener('dragover', (e) => {
        e.preventDefault();
        imageUpload.classList.add('drag-over');
    });
    
    imageUpload.addEventListener('dragleave', () => {
        imageUpload.classList.remove('drag-over');
    });
    
    imageUpload.addEventListener('drop', (e) => {
        e.preventDefault();
        imageUpload.classList.remove('drag-over');
        
        if (e.dataTransfer.files.length) {
            handleFiles(e.dataTransfer.files);
        }
    });
    
    // 关闭模态框
    document.querySelector('.close-modal').addEventListener('click', closeModal);
    
    // 自动保存功能（每30秒）
    setInterval(autoSave, 30000);
}

// 新建日记
function addNewNote() {
    currentNoteId = null;
    uploadedImages = [];
    resetEditor();
    document.getElementById('note-editor').classList.remove('hidden');
    // 设置默认日期为今天
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('note-date').value = today;
}

// 编辑日记
function editNote(id) {
    const note = notes.find(note => note.id === id);
    if (note) {
        currentNoteId = id;
        uploadedImages = note.images || [];
        fillEditor(note);
        document.getElementById('note-editor').classList.remove('hidden');
    }
}

// 删除日记
function deleteNote(id) {
    if (confirm('确定要删除这篇日记吗？')) {
        notes = notes.filter(note => note.id !== id);
        saveNotes();
        renderNotes();
    }
}

// 查看日记详情
function viewNote(id) {
    const note = notes.find(note => note.id === id);
    if (note) {
        const modalBody = document.getElementById('modal-body');
        modalBody.innerHTML = `
            <h2>${note.title}</h2>
            <p class="note-date">${formatDate(note.date)}</p>
            <div class="note-content">${note.content}</div>
            ${note.images && note.images.length > 0 ? 
                `<div class="note-images">${note.images.map(img => `<img src="${img}" alt="日记图片" style="max-width: 100%; margin: 10px 0;">`).join('')}</div>` 
                : ''}
        `;
        document.getElementById('modal').classList.remove('hidden');
    }
}

// 重置编辑器
function resetEditor() {
    document.getElementById('note-title').value = '';
    document.getElementById('note-date').value = '';
    document.getElementById('note-content').innerHTML = '';
    document.getElementById('image-preview').innerHTML = '';
}

// 填充编辑器
function fillEditor(note) {
    document.getElementById('note-title').value = note.title;
    document.getElementById('note-date').value = note.date;
    document.getElementById('note-content').innerHTML = note.content;
    renderImagePreview();
}

// 保存日记
function saveNote() {
    const title = document.getElementById('note-title').value;
    const date = document.getElementById('note-date').value;
    const content = document.getElementById('note-content').innerHTML;
    
    if (!title || !date) {
        alert('请填写标题和日期');
        return;
    }
    
    if (currentNoteId) {
        // 更新现有日记
        const noteIndex = notes.findIndex(note => note.id === currentNoteId);
        if (noteIndex !== -1) {
            notes[noteIndex] = {
                ...notes[noteIndex],
                title,
                date,
                content,
                images: uploadedImages
            };
        }
    } else {
        // 创建新日记
        const newNote = {
            id: Date.now().toString(),
            title,
            date,
            content,
            images: uploadedImages,
            createdAt: new Date().toISOString()
        };
        notes.push(newNote);
    }
    
    saveNotes();
    renderNotes();
    closeEditor();
}

// 关闭编辑器
function closeEditor() {
    document.getElementById('note-editor').classList.add('hidden');
    currentNoteId = null;
    uploadedImages = [];
    resetEditor();
}

// 关闭模态框
function closeModal() {
    document.getElementById('modal').classList.add('hidden');
}

// 处理文件选择
function handleFileSelect(e) {
    if (e.target.files.length) {
        handleFiles(e.target.files);
    }
}

// 处理文件
function handleFiles(files) {
    Array.from(files).forEach(file => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function(e) {
                uploadedImages.push(e.target.result);
                renderImagePreview();
            };
            reader.readAsDataURL(file);
        }
    });
}

// 渲染图片预览
function renderImagePreview() {
    const previewContainer = document.getElementById('image-preview');
    previewContainer.innerHTML = '';
    
    uploadedImages.forEach((image, index) => {
        const previewItem = document.createElement('div');
        previewItem.className = 'image-preview-item';
        previewItem.innerHTML = `
            <img src="${image}" alt="预览图片">
            <button class="remove-image" data-index="${index}">&times;</button>
        `;
        previewContainer.appendChild(previewItem);
    });
    
    // 添加删除图片事件
    document.querySelectorAll('.remove-image').forEach(btn => {
        btn.addEventListener('click', function() {
            const index = parseInt(this.dataset.index);
            uploadedImages.splice(index, 1);
            renderImagePreview();
        });
    });
}

// 拖拽开始事件
function handleDragStart(e) {
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', this.outerHTML);
    e.dataTransfer.setData('text/plain', this.dataset.id);
}

// 拖拽经过事件
function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    e.dataTransfer.dropEffect = 'move';
    return false;
}

// 拖拽放置事件
function handleDrop(e) {
    e.stopPropagation();
    e.preventDefault();
    
    const draggedId = e.dataTransfer.getData('text/plain');
    const draggedElement = document.querySelector(`[data-id="${draggedId}"]`);
    
    if (draggedElement !== this) {
        // 获取两个元素的索引
        const draggedIndex = notes.findIndex(note => note.id === draggedId);
        const targetIndex = notes.findIndex(note => note.id === this.dataset.id);
        
        // 重新排序数组
        const [draggedNote] = notes.splice(draggedIndex, 1);
        notes.splice(targetIndex, 0, draggedNote);
        
        // 保存并重新渲染
        saveNotes();
        renderNotes();
    }
    
    draggedElement.classList.remove('dragging');
    return false;
}

// 自动保存功能
function autoSave() {
    // 检查是否有未保存的编辑
    const editor = document.getElementById('note-editor');
    if (!editor.classList.contains('hidden')) {
        const title = document.getElementById('note-title').value;
        const date = document.getElementById('note-date').value;
        const content = document.getElementById('note-content').innerHTML;
        
        if (title || content) {
            // 这里可以添加自动保存提示
            console.log('自动保存中...');
        }
    }
}

// 初始化应用
initApp();