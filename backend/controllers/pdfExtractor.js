const axios = require('axios');
const pdf = require('pdf-parse');

/**
 * Extract text from a PDF file given its URL (e.g., Cloudinary URL)
 * @param {string} pdfUrl - URL of the PDF file
 * @returns {Promise<string>} - Extracted text content
 */
async function extractTextFromPdfUrl(pdfUrl) {
    try {
        console.log('Downloading PDF from URL:', pdfUrl);

        // Download PDF as buffer
        const response = await axios.get(pdfUrl, {
            responseType: 'arraybuffer'
        });

        const pdfBuffer = Buffer.from(response.data);

        console.log('Parsing PDF content... Buffer size:', pdfBuffer.length);

        // Parse PDF using pdf-parse v1.x simple API
        const data = await pdf(pdfBuffer);

        console.log('PDF parsed successfully. Text length:', data.text.length);

        return data.text;
    } catch (error) {
        console.error('Error extracting text from PDF:', error);
        throw new Error(`Failed to extract text from PDF: ${error.message}`);
    }
}

/**
 * Extract text from a PDF buffer
 * @param {Buffer} pdfBuffer - PDF file buffer
 * @returns {Promise<string>} - Extracted text content
 */
async function extractTextFromPdfBuffer(pdfBuffer) {
    try {
        const data = await pdf(pdfBuffer);
        return data.text;
    } catch (error) {
        console.error('Error extracting text from PDF buffer:', error);
        throw new Error(`Failed to extract text from PDF: ${error.message}`);
    }
}

module.exports = {
    extractTextFromPdfUrl,
    extractTextFromPdfBuffer
};
