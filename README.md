# Renk Atölyesi

Gerçekçi WebGL boya karıştırma ve renk eşleştirme oyunu. Tamamen **zero-build** (kurulum ve derleme gerektirmeyen) statik HTML/CSS/JavaScript yapısıyla çalışır.

## Özellikler

- **Akışkan WebGL Boya Motoru:** Gerçekçi Kubelka-Munk tabanlı pigment karıştırma, doğal parlaklık ve 3D menisküs gölgeleme.
- **Eşleştir & Serbest Karışım Modları:** Standart ve mevsimlik paletler, rastgele karıştırılmış paletler ve özel renk seçici (`Renk Seç`).
- **Günlük Bulmacalar:** Her gün tarih tabanlı olarak otomatik üretilen 3 bulmaca (Kolay, Orta, Zor) ve ertesi gün açılan **Dünün Cevapları**.
- **Fiziksel Yarısını At Animasyonu:** 3 aşamalı kesme/sıyırma animasyonu ve anlık GPU tabanlı **Geri Al** desteği.
- **Kartela (Renk Defteri):** Kayıtlı renkleri tarayıcı `localStorage` üzerinde saklama, arama, filtreleme ve özel palet oluşturma.
- **TR / EN ve Tema Desteği:** Aydınlık Atölye ve Gece Stüdyosu temaları, sağ/sol el modu ve Web Audio ses efektleri.

## Yerel Çalıştırma

Herhangi bir kurulum veya sunucu gerekmez:

- Doğrudan `index.html` dosyasını tarayıcında açabilirsin.
- Windows'ta `oyna.bat` dosyasına çift tıklayarak oyunu hızlıca başlatabilirsin.

## Klavye Kısayolları

| Tuş | İşlev |
| --- | --- |
| `1` – `9` | İlgili boyadan 1 damla ekle |
| `Z` | Son işlemi geri al |
| `Enter` | Hazır karışımı tamamla / gönder |
| `Escape` | Açık pencere veya çekmeceyi kapat |
