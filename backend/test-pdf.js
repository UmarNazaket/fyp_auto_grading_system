const pdf = require('pdf-parse');
const axios = require('axios');

async function test() {
  try {
    const url = 'https://res.cloudinary.com/dotlnbkm4/raw/upload/v1768295906/student-submissions/assignment_1768295904764.pdf';
    const response = await axios.get(url, { responseType: 'arraybuffer' });
    const buffer = Buffer.from(response.data);
    
    // Try different approaches
    console.log('pdf module:', Object.keys(pdf));
    
    // Approach 1: Direct call (old pdf-parse v1)
    // const data = await pdf(buffer);
    
    // Approach 2: Use PDFParse class with options
    const parser = new pdf.PDFParse({ verbosity: 0 });
    const data = await parser.parse(buffer);
    
    console.log('Success! Text length:', data.text.length);
    console.log('First 200 chars:', data.text.substring(0, 200));
  } catch (e) {
    console.error('Error:', e.message);
  }
}

test();
