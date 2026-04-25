import {
    auth, db, storage,
    signInWithEmailAndPassword, onAuthStateChanged, signOut,
    collection, addDoc, getDocs, deleteDoc, doc, onSnapshot, query, orderBy, setDoc,
    ref, uploadBytes, getDownloadURL
} from "./firebase-config.js";

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('addProductForm');
    const productList = document.getElementById('adminProductList');
    const ordersList = document.getElementById('adminOrdersList');
    const loginOverlay = document.getElementById('adminLoginOverlay');
    const statusText = document.getElementById('uploadStatus');
    const submitBtn = document.getElementById('submitBtn');

    const statTotalProducts = document.getElementById('statTotalProducts');
    const statTotalOrders = document.getElementById('statTotalOrders');
    const currentProductCount = document.getElementById('currentProductCount');

    window.checkAdminPass = () => {
        const email = document.getElementById('adminEmail').value;
        const pass = document.getElementById('adminPass').value;
        if (!email || !pass) return alert('برجاء ادخال البيانات');

        signInWithEmailAndPassword(auth, email, pass)
            .then(() => loginOverlay.style.display = 'none')
            .catch(err => alert('خطأ في الدخول: ' + err.message));
    };

    onAuthStateChanged(auth, (user) => {
        if (user) {
            loginOverlay.style.display = 'none';
            renderAdminList();
            renderOrdersList();
            renderInventoryList();
            renderAnalytics();
            renderFaqList();
            renderGalleryList();
            loadSiteSettings();
        } else {
            loginOverlay.style.display = 'flex';
        }
    });

    window.logout = () => {
        if (confirm('هل تريد تسجيل الخروج؟')) {
            signOut(auth).then(() => location.reload());
        }
    };

    function renderAdminList() {
        onSnapshot(query(collection(db, "products"), orderBy("createdAt", "desc")), (snapshot) => {
            productList.innerHTML = '';
            const count = snapshot.size;
            statTotalProducts.innerText = count;
            currentProductCount.innerText = `${count} منتج`;

            if (snapshot.empty) {
                productList.innerHTML = '<p style="grid-column:1/-1; text-align:center; padding:2rem; color:#666;">لا توجد منتجات حالياً.</p>';
                return;
            }

            snapshot.forEach((docSnap) => {
                const p = docSnap.data();
                const id = docSnap.id;
                productList.innerHTML += `
                    <div class="product-item">
                        <img src="${p.img}" alt="${p.name}">
                        <div class="product-item-content">
                            <h4>${p.name}</h4>
                            <p style="font-size: 0.9rem; font-weight: 700; color: var(--secondary);">${p.price || 0} ${p.currency || 'USD'}</p>
                            <p style="font-size: 0.8rem; color: var(--text-light); margin-bottom: 5px;">${p.category || 'بدون تصنيف'}</p>
                            <p style="font-size: 0.9rem; font-weight: 700; color: var(--primary); margin-bottom: 10px;">المخزون: ${p.stock || 0}</p>
                            <button class="delete-btn" onclick="deleteProduct('${id}')">
                                <i class="fas fa-trash-alt"></i> حذف المنتج
                            </button>
                        </div>
                    </div>
                `;
            });
        });
    }

    window.deleteProduct = async (id) => {
        if (confirm('هل أنت متأكد من حذف هذا المنتج نهائياً؟')) {
            try {
                await deleteDoc(doc(db, "products", id));
            } catch (e) {
                alert('خطأ أثناء الحذف: ' + e.message);
            }
        }
    };

    function renderOrdersList() {
        onSnapshot(query(collection(db, "orders"), orderBy("date", "desc")), (snapshot) => {
            statTotalOrders.innerText = snapshot.size;

            if (snapshot.empty) {
                ordersList.innerHTML = `
                    <div style="text-align: center; padding: 4rem;">
                        <i class="fas fa-clipboard-list" style="font-size: 3rem; color: #eee; margin-bottom: 1rem;"></i>
                        <p style="color: #666;">لا توجد طلبات مسجلة حتى الآن.</p>
                    </div>`;
                return;
            }

            ordersList.innerHTML = '';
            snapshot.forEach((docSnap) => {
                const order = docSnap.data();
                const id = docSnap.id;
                const date = new Date(order.date).toLocaleString('ar-EG', {
                    year: 'numeric', month: 'long', day: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                });

                ordersList.innerHTML += `
                    <div class="order-card">
                        <div class="order-header">
                            <div class="order-id">
                                <i class="fas fa-hashtag"></i> طلب رقم ${id.slice(0, 6)}
                            </div>
                            <div class="order-date">
                                <i class="far fa-calendar-alt"></i> ${date}
                            </div>
                        </div>
                        <div class="order-details-grid">
                            <div class="customer-info">
                                <div class="info-item">
                                    <i class="fas fa-user"></i>
                                    <div><label>العميل</label><span>${order.name}</span></div>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-phone"></i>
                                    <div><label>الهاتف</label><span dir="ltr">${order.phone}</span></div>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-map-marker-alt"></i>
                                    <div><label>العنوان</label><span>${order.country} - ${order.city} - ${order.street}</span></div>
                                </div>
                            </div>
                            <div class="order-items-box">
                                <h5><i class="fas fa-shopping-basket"></i> المنتجات المطلوبة</h5>
                                <ul class="order-items-list">
                                    ${order.items.map(item => `<li>${item}</li>`).join('')}
                                </ul>
                            </div>
                        </div>
                        <div style="margin-top: 1.5rem; display: flex; justify-content: flex-end;">
                            <button class="delete-btn" style="width: auto;" onclick="deleteOrder('${id}')">
                                <i class="fas fa-check-circle"></i> تم التنفيذ / حذف من السجل
                            </button>
                        </div>
                    </div>
                `;
            });
        });
    }

    function renderInventoryList() {
        const inventoryList = document.getElementById('inventoryList');
        onSnapshot(collection(db, "products"), (snapshot) => {
            inventoryList.innerHTML = '';
            snapshot.forEach((docSnap) => {
                const p = docSnap.data();
                const stockStatus = p.stock > 10 ? 
                    '<span style="color: #2ecc71; background: rgba(46, 204, 113, 0.1); padding: 4px 10px; border-radius: 20px; font-size: 0.8rem;">متوفر</span>' : 
                    '<span style="color: #e74c3c; background: rgba(231, 76, 60, 0.1); padding: 4px 10px; border-radius: 20px; font-size: 0.8rem;">مخزون منخفض</span>';
                
                inventoryList.innerHTML += `
                    <tr style="border-bottom: 1px solid #f1f1f1;">
                        <td style="padding: 1rem; display: flex; align-items: center; gap: 10px;">
                            <img src="${p.img}" style="width: 40px; height: 40px; border-radius: 8px; object-fit: cover;">
                            <span>${p.name}</span>
                        </td>
                        <td style="padding: 1rem; color: var(--text-light);">${p.category || 'عام'}</td>
                        <td style="padding: 1rem; font-weight: 600;">${p.price || 0} ${p.currency || 'USD'}</td>
                        <td style="padding: 1rem; font-weight: 700;">${p.stock || 0} طن</td>
                        <td style="padding: 1rem;">${stockStatus}</td>
                    </tr>
                `;
            });
        });
    }

    let ordersChart = null;
    function renderAnalytics() {
        const ctx = document.getElementById('ordersChart').getContext('2d');
        
        onSnapshot(collection(db, "orders"), (snapshot) => {
            const data = {};
            snapshot.forEach(docSnap => {
                const order = docSnap.data();
                const date = new Date(order.date).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
                data[date] = (data[date] || 0) + 1;
            });

            const labels = Object.keys(data).reverse().slice(0, 7);
            const counts = labels.map(l => data[l]);

            if (ordersChart) ordersChart.destroy();
            ordersChart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'عدد الطلبات',
                        data: counts,
                        borderColor: '#10542c',
                        backgroundColor: 'rgba(16, 84, 44, 0.1)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: { beginAtZero: true, grid: { display: false } },
                        x: { grid: { display: false } }
                    }
                }
            });
        });
    }

    window.deleteOrder = async (id) => {
        if (confirm('هل تريد نقل هذا الطلب للأرشيف (حذفه من القائمة الحالية)؟')) {
            await deleteDoc(doc(db, "orders", id));
        }
    };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const file = document.getElementById('pImageFile').files[0];
        if (!file) return alert('برجاء اختيار صورة للمنتج');

        submitBtn.disabled = true;
        statusText.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري رفع الصورة والبيانات...';

        try {
            const storageRef = ref(storage, 'products/' + Date.now() + '_' + file.name);
            const snapshot = await uploadBytes(storageRef, file);
            const downloadURL = await getDownloadURL(snapshot.ref);

            const newProduct = {
                name: document.getElementById('pName').value,
                nameEn: document.getElementById('pNameEn').value || '',
                category: document.getElementById('pCategory').value,
                stock: parseInt(document.getElementById('pStock').value) || 0,
                price: parseFloat(document.getElementById('pPrice').value) || 0,
                currency: document.getElementById('pCurrency').value,
                desc: document.getElementById('pDesc').value,
                img: downloadURL,
                createdAt: new Date().toISOString()
            };

            await addDoc(collection(db, "products"), newProduct);
            form.reset();
            statusText.innerHTML = '<i class="fas fa-check-circle"></i> تم الحفظ بنجاح!';
            setTimeout(() => statusText.innerText = '', 3000);
        } catch (e) {
            alert('خطأ أثناء الحفظ: ' + e.message);
            statusText.innerText = '';
        } finally {
            submitBtn.disabled = false;
        }
    });

    function renderFaqList() {
        onSnapshot(collection(db, "faq"), (snapshot) => {
            const list = document.getElementById('adminFaqList');
            list.innerHTML = '';
            snapshot.forEach(docSnap => {
                const faq = docSnap.data();
                list.innerHTML += `
                    <div style="background: #f8fafc; padding: 1rem; border-radius: 12px; margin-bottom: 1rem; border: 1px solid #edf2f7;">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <strong>AR: ${faq.question}</strong><br>
                                <small>EN: ${faq.questionEn || '-'}</small>
                            </div>
                            <button class="delete-btn" style="width: auto; padding: 5px 10px;" onclick="deleteFaq('${docSnap.id}')">حذف</button>
                        </div>
                    </div>
                `;
            });
        });
    }

    document.getElementById('addFaqForm').onsubmit = async (e) => {
        e.preventDefault();
        const question = document.getElementById('faqQuestion').value;
        const questionEn = document.getElementById('faqQuestionEn').value;
        const answer = document.getElementById('faqAnswer').value;
        const answerEn = document.getElementById('faqAnswerEn').value;
        
        await addDoc(collection(db, "faq"), { 
            question, 
            questionEn, 
            answer, 
            answerEn, 
            createdAt: new Date().toISOString() 
        });
        e.target.reset();
    };

    window.deleteFaq = async (id) => {
        if (confirm('حذف هذا السؤال؟')) await deleteDoc(doc(db, "faq", id));
    };

    function renderGalleryList() {
        onSnapshot(collection(db, "gallery"), (snapshot) => {
            const list = document.getElementById('adminGalleryList');
            list.innerHTML = '';
            snapshot.forEach(docSnap => {
                const img = docSnap.data();
                list.innerHTML += `
                    <div style="position: relative;">
                        <img src="${img.url}" style="width: 100%; height: 100px; object-fit: cover; border-radius: 10px;">
                        <button onclick="deleteGalleryImg('${docSnap.id}')" style="position: absolute; top: 5px; right: 5px; background: red; color: white; border: none; border-radius: 50%; cursor: pointer;">&times;</button>
                    </div>
                `;
            });
        });
    }

    document.getElementById('uploadGalleryForm').onsubmit = async (e) => {
        e.preventDefault();
        const file = document.getElementById('galleryFile').files[0];
        if (!file) return;
        const submitBtn = document.getElementById('gallerySubmitBtn');
        submitBtn.disabled = true;
        try {
            const storageRef = ref(storage, 'gallery/' + Date.now() + '_' + file.name);
            const snapshot = await uploadBytes(storageRef, file);
            const url = await getDownloadURL(snapshot.ref);
            await addDoc(collection(db, "gallery"), { url, createdAt: new Date().toISOString() });
            e.target.reset();
        } catch (err) { alert(err.message); }
        finally { submitBtn.disabled = false; }
    };

    window.deleteGalleryImg = async (id) => {
        if (confirm('حذف هذه الصورة؟')) await deleteDoc(doc(db, "gallery", id));
    };

    async function loadSiteSettings() {
        onSnapshot(doc(db, "siteSettings", "settings"), (docSnap) => {
            if (docSnap.exists()) {
                const s = docSnap.data();
                document.getElementById('whyTitleAr').value = s.whyTitleAr || '';
                document.getElementById('whyTitleEn').value = s.whyTitleEn || '';
                document.getElementById('trustTextAr').value = s.trustTextAr || '';
                document.getElementById('trustTextEn').value = s.trustTextEn || '';
            }
        });
    }

    document.getElementById('siteTextsForm').onsubmit = async (e) => {
        e.preventDefault();
        const data = {
            whyTitleAr: document.getElementById('whyTitleAr').value,
            whyTitleEn: document.getElementById('whyTitleEn').value,
            trustTextAr: document.getElementById('trustTextAr').value,
            trustTextEn: document.getElementById('trustTextEn').value
        };
        await setDoc(doc(db, "siteSettings", "settings"), data);
        alert('تم حفظ نصوص الموقع بنجاح');
    };

    const initQR = () => {
        const siteURL = 'https://web-baraka-navy.vercel.app/';
        const qrImg = document.getElementById('qrImage');
        const linkText = document.getElementById('siteLinkText');

        const qrFullURL = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(siteURL)}`;
        qrImg.src = qrFullURL;
        linkText.innerText = siteURL;

        window.downloadQR = () => {
            fetch(qrFullURL)
                .then(response => response.blob())
                .then(blob => {
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'AlBaraka_QR.png';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                });
        };

        window.copyLink = () => {
            navigator.clipboard.writeText(siteURL).then(() => {
                alert('تم نسخ رابط الموقع بنجاح');
            });
        };
    };

    initQR();
});
