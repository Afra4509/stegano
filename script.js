document.addEventListener('DOMContentLoaded', () => {
    const tabs = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    // Tab switching logic
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));

            tab.classList.add('active');
            document.getElementById(`${tab.dataset.tab}-tab`).classList.add('active');
        });
    });

    // Elements
    const encodeImageInput = document.getElementById('encode-image');
    const encodePreview = document.getElementById('encode-preview');
    const encodePreviewContainer = encodePreview.parentElement;
    const encodeText = document.getElementById('encode-text');
    const encodeBtn = document.getElementById('encode-btn');
    const encodeError = document.getElementById('encode-error');

    const decodeImageInput = document.getElementById('decode-image');
    const decodePreview = document.getElementById('decode-preview');
    const decodePreviewContainer = decodePreview.parentElement;
    const decodeBtn = document.getElementById('decode-btn');
    const decodeText = document.getElementById('decode-text');
    const decodeError = document.getElementById('decode-error');
    const resultGroup = document.querySelector('.result-group');

    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    let currentEncodeImage = null;
    let currentDecodeImage = null;

    // Handle Image Upload - Encode
    encodeImageInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                currentEncodeImage = new Image();
                currentEncodeImage.onload = () => {
                    encodePreview.src = currentEncodeImage.src;
                    encodePreviewContainer.style.display = 'block';
                    encodeError.textContent = '';
                };
                currentEncodeImage.src = event.target.result;
            };
            reader.readAsDataURL(file);
        } else {
            encodePreviewContainer.style.display = 'none';
            currentEncodeImage = null;
        }
    });

    // Handle Image Upload - Decode
    decodeImageInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                currentDecodeImage = new Image();
                currentDecodeImage.onload = () => {
                    decodePreview.src = currentDecodeImage.src;
                    decodePreviewContainer.style.display = 'block';
                    decodeError.textContent = '';
                    resultGroup.style.display = 'none';
                    decodeText.value = '';
                };
                currentDecodeImage.src = event.target.result;
            };
            reader.readAsDataURL(file);
        } else {
            decodePreviewContainer.style.display = 'none';
            currentDecodeImage = null;
        }
    });

    // Steganography Utils
    function textToBinary(text) {
        const encoder = new TextEncoder();
        const bytes = encoder.encode(text);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
            binary += bytes[i].toString(2).padStart(8, '0');
        }
        return binary;
    }

    function binaryToText(binary) {
        const bytes = new Uint8Array(Math.floor(binary.length / 8));
        for (let i = 0; i < bytes.length; i++) {
            bytes[i] = parseInt(binary.substring(i * 8, i * 8 + 8), 2);
        }
        const decoder = new TextDecoder();
        return decoder.decode(bytes);
    }

    // Encode Action
    encodeBtn.addEventListener('click', () => {
        encodeError.textContent = '';
        encodeError.style.color = '#ef4444';
        
        if (!currentEncodeImage) {
            encodeError.textContent = 'Harap pilih gambar terlebih dahulu.';
            return;
        }

        const text = encodeText.value.trim();
        if (!text) {
            encodeError.textContent = 'Harap masukkan pesan rahasia.';
            return;
        }

        try {
            canvas.width = currentEncodeImage.width;
            canvas.height = currentEncodeImage.height;
            ctx.drawImage(currentEncodeImage, 0, 0);

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const binaryMessage = textToBinary(text);
            const messageLength = binaryMessage.length;
            
            // 32 bits for length
            const lengthBinary = messageLength.toString(2).padStart(32, '0');
            const fullBinary = lengthBinary + binaryMessage;

            // Maximum capacity (skipping alpha channel, 3 bytes per pixel)
            const maxBits = (imageData.data.length / 4) * 3;
            if (fullBinary.length > maxBits) {
                encodeError.textContent = `Kapasitas gambar tidak cukup. Maksimal: ${Math.floor(maxBits/8)} karakter.`;
                return;
            }

            let bitIndex = 0;
            for (let i = 0; i < imageData.data.length; i++) {
                // Skip Alpha channel (i % 4 === 3)
                if ((i + 1) % 4 === 0) continue;

                if (bitIndex < fullBinary.length) {
                    const bit = parseInt(fullBinary[bitIndex], 10);
                    // Clear LSB and set it to 'bit'
                    imageData.data[i] = (imageData.data[i] & ~1) | bit;
                    bitIndex++;
                } else {
                    break;
                }
            }

            ctx.putImageData(imageData, 0, 0);

            // Download the image
            // Must be PNG to preserve LSB
            const dataURL = canvas.toDataURL('image/png');
            const link = document.createElement('a');
            link.download = 'stegano_encoded.png';
            link.href = dataURL;
            link.click();
            
            encodeError.style.color = '#10b981'; // Green color for success
            encodeError.textContent = 'Gambar berhasil diunduh! Buka tab Decode untuk membacanya.';

        } catch (err) {
            console.error(err);
            encodeError.textContent = 'Terjadi kesalahan saat encode gambar.';
        }
    });

    // Decode Action
    decodeBtn.addEventListener('click', () => {
        decodeError.textContent = '';
        resultGroup.style.display = 'none';
        decodeText.value = '';

        if (!currentDecodeImage) {
            decodeError.textContent = 'Harap pilih gambar terlebih dahulu.';
            return;
        }

        try {
            canvas.width = currentDecodeImage.width;
            canvas.height = currentDecodeImage.height;
            ctx.drawImage(currentDecodeImage, 0, 0);

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            
            let lengthBinary = '';
            let dataIndex = 0;

            // Read 32 bits for length
            while (lengthBinary.length < 32 && dataIndex < imageData.data.length) {
                if ((dataIndex + 1) % 4 !== 0) {
                    lengthBinary += (imageData.data[dataIndex] & 1).toString();
                }
                dataIndex++;
            }

            const messageLength = parseInt(lengthBinary, 2);
            const maxBits = (imageData.data.length / 4) * 3;

            // Basic validation
            if (messageLength === 0 || messageLength > maxBits) {
                decodeError.textContent = 'Tidak ada pesan tersembunyi yang valid atau gambar bukan dari encode steganografi.';
                return;
            }

            let binaryMessage = '';
            while (binaryMessage.length < messageLength && dataIndex < imageData.data.length) {
                if ((dataIndex + 1) % 4 !== 0) {
                    binaryMessage += (imageData.data[dataIndex] & 1).toString();
                }
                dataIndex++;
            }

            const decodedText = binaryToText(binaryMessage);
            if (decodedText) {
                decodeText.value = decodedText;
                resultGroup.style.display = 'block';
            } else {
                decodeError.textContent = 'Gagal decode pesan. Pastikan gambar berasal dari fitur Encode website ini.';
            }

        } catch (err) {
            console.error(err);
            decodeError.textContent = 'Terjadi kesalahan saat decode gambar.';
        }
    });
});
