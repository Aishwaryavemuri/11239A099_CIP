/**
 * Image-based CAPTCHA Generator
 * Generates distorted text images with mixed-case letters and numbers
 */

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

export const generateCaptchaCode = (length = 6) => {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
  }
  return code;
};

export const drawCaptchaImage = (canvas, code) => {
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;

  // Clear canvas
  ctx.fillStyle = '#f0f4ff';
  ctx.fillRect(0, 0, width, height);

  // Add noise circles
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = `rgba(200, 210, 230, ${Math.random() * 0.5 + 0.2})`;
    ctx.beginPath();
    ctx.arc(
      Math.random() * width,
      Math.random() * height,
      Math.random() * 15 + 5,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Add noise lines
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = `rgba(150, 170, 210, ${Math.random() * 0.4 + 0.2})`;
    ctx.lineWidth = Math.random() * 2 + 1;
    ctx.beginPath();
    ctx.moveTo(Math.random() * width, Math.random() * height);
    ctx.lineTo(Math.random() * width, Math.random() * height);
    ctx.stroke();
  }

  // Draw text
  const charWidth = width / code.length;
  const charHeight = height * 0.6;

  for (let i = 0; i < code.length; i++) {
    ctx.save();

    // Random color for each character (dark colors)
    const colors = ['#1d3e7f', '#2d5a3d', '#5a2d3d', '#3d2d5a', '#4a4a40'];
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];

    // Position
    const x = charWidth * i + charWidth / 2;
    const y = height / 2 + 8;

    // Random font size (larger for readability)
    const fontSize = Math.random() * 12 + 28;
    ctx.font = `bold ${fontSize}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Random rotation
    ctx.translate(x, y);
    ctx.rotate((Math.random() - 0.5) * 0.6);

    // Random distortion
    ctx.transform(1 + Math.random() * 0.2 - 0.1, Math.random() * 0.3 - 0.15, 0, 1, 0, 0);

    // Draw character
    ctx.fillText(code[i], 0, 0);

    ctx.restore();
  }

  // Add border
  ctx.strokeStyle = '#d0d9ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, width, height);
};

export const verifyCaptcha = (userInput, captchaCode) => {
  return userInput.trim().toUpperCase() === captchaCode.toUpperCase();
};

export default {
  generateCaptchaCode,
  drawCaptchaImage,
  verifyCaptcha
};
