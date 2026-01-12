const cloudinary = require('cloudinary').v2;
const stream = require('stream');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'dotlnbkm4',
  api_key: process.env.CLOUDINARY_API_KEY || '427971554425965',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'SzPZltRTtDTrb1xMvYPSZkKo3DY'
});

const uploadPdfToCloudinary = async (file, folder = 'assignments') => {
  return new Promise((resolve, reject) => {
    // Create upload stream
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'raw',
        folder: folder,
        public_id: `assignment_${Date.now()}`,
        format: 'pdf',
        type: 'upload',
        access_mode: 'public', // Ensure PDFs are publicly accessible
        overwrite: false,
        tags: ['assignment', 'pdf']
      },
      (error, result) => {
        if (error) {
          console.error('Cloudinary upload error:', error);
          reject(error);
        } else {
          resolve(result);
        }
      }
    );

    // Create readable stream from buffer
    const bufferStream = new stream.PassThrough();
    bufferStream.end(file.buffer);

    // Pipe buffer to Cloudinary upload stream
    bufferStream.pipe(uploadStream);
  });
};

module.exports = {
  uploadPdfToCloudinary
};