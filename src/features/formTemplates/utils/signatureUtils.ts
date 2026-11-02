/**
 * Helper utilities for digital signature rendering and file preparation.
 */

/**
 * Generates an elegant digital signature sample as a PNG Blob.
 * Uses HTML5 Canvas so the image can be uploaded to Object Storage (MinIO) as a real PNG file.
 */
export const generateSampleSignatureBlob = (fullName: string): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 240;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Cannot get canvas 2d context"));
        return;
      }

      // Clear with transparent background
      ctx.clearRect(0, 0, 480, 240);

      // Draw primary signature strokes (smooth blue ink style)
      ctx.strokeStyle = "#1e40af";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.moveTo(50, 150);
      ctx.bezierCurveTo(90, 40, 160, 130, 230, 70);
      ctx.bezierCurveTo(280, 30, 330, 130, 400, 100);
      ctx.stroke();

      // Draw flourish under-loop
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(110, 125);
      ctx.bezierCurveTo(180, 175, 270, 120, 350, 145);
      ctx.bezierCurveTo(390, 160, 420, 135, 435, 110);
      ctx.stroke();

      // Dot of the signature
      ctx.fillStyle = "#1e40af";
      ctx.beginPath();
      ctx.arc(385, 80, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Printed signer name below signature
      ctx.fillStyle = "#1e3a8a";
      ctx.font = "italic bold 22px 'Times New Roman', serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fullName || "Người ký", 240, 205);

      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Canvas toBlob failed"));
        }
      }, "image/png");
    } catch (e) {
      reject(e);
    }
  });
};
