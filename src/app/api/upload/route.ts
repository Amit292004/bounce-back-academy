import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { put } from '@vercel/blob';
import { logger } from '@/lib/logger';
import { getAdminSession, getStudentSession } from '@/lib/adminAuth';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_ADMIN_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
  'video/mp4',
  'video/webm',
]);

export async function POST(request: Request) {
  const [admin, student] = await Promise.all([getAdminSession(), getStudentSession()]);
  if (!admin && !student) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const data = await request.formData();
    const file: File | null = data.get('file') as unknown as File;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const maxBytes = admin ? 25 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File too large. Maximum allowed is ${admin ? '25MB' : '5MB'}.` },
        { status: 413 }
      );
    }

    const isPDF = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!admin && (isPDF || !ALLOWED_IMAGE_MIME_TYPES.has(file.type))) {
      return NextResponse.json({ error: 'Only PNG, JPG, WEBP, or GIF images are allowed.' }, { status: 400 });
    }
    if (admin && file.type && !ALLOWED_ADMIN_MIME_TYPES.has(file.type) && !isPDF) {
      return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 });
    }

    if (isPDF) {
      // --- VERCEL BLOB FOR PDFs ---
      const blob = await put(file.name, file, {
        access: 'public',
      });
      return NextResponse.json({ url: blob.url });
    } else {
      // --- CLOUDINARY FOR IMAGES/VIDEOS ---
      // Convert file to base64 for Cloudinary
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const base64File = `data:${file.type};base64,${buffer.toString('base64')}`;

      // Sanitize filename for Cloudinary public_id
      const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
      const sanitizedName = fileNameWithoutExt.replace(/[^a-zA-Z0-9]/g, '_');
      const uniqueFileName = `${sanitizedName}-${Date.now()}`;
      
      const result = await cloudinary.uploader.upload(base64File, {
        folder: 'bba_uploads',
        resource_type: 'auto', // Use auto to let Cloudinary decide
        public_id: uniqueFileName,
        use_filename: true,
        unique_filename: false
      });

      return NextResponse.json({ url: result.secure_url || result.url });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Upload Failed';
    logger.error('Upload error:', message);
    return NextResponse.json({ error: 'Upload Failed' }, { status: 500 });
  }
}

