const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.database();

// 监听笔记更新，处理冲突
exports.onNoteUpdate = functions.database.ref('/users/{uid}/notes/{noteId}')
    .onWrite((change, context) => {
        const noteId = context.params.noteId;
        const noteData = change.after.val();
        
        // 更新协作会话中的内容
        if (noteData) {
            const collaborationRef = db.ref(`/collaboration/${noteId}`);
            return Promise.all([
                collaborationRef.child('content').set(noteData.content),
                collaborationRef.child('title').set(noteData.title),
                collaborationRef.child('lastUpdated').set(admin.database.ServerValue.TIMESTAMP)
            ]);
        }
        
        return null;
    });

// 监听协作内容更新，同步到用户笔记
exports.onCollaborationUpdate = functions.database.ref('/collaboration/{noteId}/content')
    .onWrite((change, context) => {
        const noteId = context.params.noteId;
        const content = change.after.val();
        
        // 查找所有拥有该笔记的用户并更新
        const usersRef = db.ref('/users');
        return usersRef.once('value').then(snapshot => {
            const promises = [];
            snapshot.forEach(userSnapshot => {
                const userId = userSnapshot.key;
                const notesRef = db.ref(`/users/${userId}/notes/${noteId}`);
                promises.push(
                    notesRef.child('content').set(content),
                    notesRef.child('updatedAt').set(admin.database.ServerValue.TIMESTAMP)
                );
            });
            return Promise.all(promises);
        });
    });

// 清理过期的协作会话
exports.cleanupCollaboration = functions.pubsub.schedule('every 1 hours')
    .onRun((context) => {
        const collaborationRef = db.ref('/collaboration');
        const now = Date.now();
        const cutoffTime = now - (24 * 60 * 60 * 1000); // 24小时前
        
        return collaborationRef.once('value').then(snapshot => {
            const promises = [];
            snapshot.forEach(sessionSnapshot => {
                const sessionId = sessionSnapshot.key;
                const lastUpdated = sessionSnapshot.child('lastUpdated').val();
                
                if (lastUpdated && lastUpdated < cutoffTime) {
                    promises.push(collaborationRef.child(sessionId).remove());
                }
            });
            return Promise.all(promises);
        });
    });

// 处理操作历史记录
exports.onNoteChange = functions.database.ref('/users/{uid}/notes/{noteId}')
    .onWrite((change, context) => {
        const noteId = context.params.noteId;
        const noteData = change.after.val();
        const previousData = change.before.val();
        
        if (noteData) {
            // 创建历史记录
            const historyRef = db.ref(`/history/${noteId}`).push();
            return historyRef.set({
                timestamp: admin.database.ServerValue.TIMESTAMP,
                userId: context.params.uid,
                type: previousData ? 'update' : 'create',
                data: noteData,
                previousData: previousData || null
            });
        }
        
        return null;
    });

// 处理图片上传完成后的元数据更新
exports.onImageUpload = functions.storage.object()
    .onFinalize((object) => {
        const filePath = object.name;
        const fileName = filePath.split('/').pop();
        const userId = filePath.split('/')[1];
        
        // 更新图片元数据
        const imageRef = db.ref(`/users/${userId}/images/${fileName}`);
        return imageRef.set({
            name: fileName,
            url: `https://firebasestorage.googleapis.com/v0/b/${object.bucket}/o/${encodeURIComponent(filePath)}?alt=media&token=${object.metadata.firebaseStorageDownloadTokens}`,
            size: object.size,
            contentType: object.contentType,
            uploadedAt: admin.database.ServerValue.TIMESTAMP
        });
    });