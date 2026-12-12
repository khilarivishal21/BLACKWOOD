const { describe, it, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Writable } = require('node:stream');
const mongoose = require('mongoose');

const { connectDB } = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/modules/users/user.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const authService = require('../src/modules/auth/auth.service');
const storageService = require('../src/services/storage/storage.service');

describe('Cloudinary Storage & Hotel Image Lifecycle', () => {
  let server;
  let baseUrl;
  let ownerToken;
  let otherOwnerToken;
  let hotelId;
  const createdEmails = [];
  const originalProvider = process.env.STORAGE_PROVIDER;

  before(async () => {
    const conn = await connectDB();
    assert.equal(conn.connected, true);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
        resolve();
      });
    });

    const tag = Date.now();
    const o1 = `cld.owner1.${tag}@blackwood.test`;
    const o2 = `cld.owner2.${tag}@blackwood.test`;
    createdEmails.push(o1, o2);

    const owner = await User.create({
      fullName: 'Cloudinary Owner',
      email: o1,
      password: 'Password123',
      role: 'HOTEL_OWNER',
    });
    await User.create({
      fullName: 'Other Owner',
      email: o2,
      password: 'Password123',
      role: 'HOTEL_OWNER',
    });

    ownerToken = (await authService.login({ email: o1, password: 'Password123' })).accessToken;
    otherOwnerToken = (await authService.login({ email: o2, password: 'Password123' })).accessToken;

    const hotel = await Hotel.create({
      ownerId: owner._id,
      name: `Cloudinary Hotel ${tag}`,
      slug: `cloudinary-hotel-${tag}`,
      description: 'Luxury beachfront property for testing Cloudinary image lifecycle.',
      address: { street: '1 Ocean Rd', city: 'Goa', country: 'India' },
      starRating: 5,
    });
    hotelId = hotel._id.toString();
  });

  afterEach(() => {
    storageService.resetCloudinaryClient();
    process.env.STORAGE_PROVIDER = originalProvider;
  });

  after(async () => {
    if (hotelId) await Hotel.deleteOne({ _id: hotelId });
    if (createdEmails.length > 0) await User.deleteMany({ email: { $in: createdEmails } });
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close();
  });

  it('rejects missing Cloudinary credentials, invalid MIME types, oversized files, and stream errors', async () => {
    process.env.STORAGE_PROVIDER = 'cloudinary';
    const prevName = process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_CLOUD_NAME;

    await assert.rejects(
      () =>
        storageService.uploadImage(
          { buffer: Buffer.from('abc'), mimetype: 'image/png', size: 3 },
          'hotels/test'
        ),
      (err) => err.statusCode === 500
    );

    if (prevName !== undefined) process.env.CLOUDINARY_CLOUD_NAME = prevName;

    await assert.rejects(
      () =>
        storageService.uploadImage(
          { buffer: Buffer.from('pdf'), mimetype: 'application/pdf', size: 3 },
          'hotels/test'
        ),
      (err) => err.statusCode === 400
    );

    await assert.rejects(
      () =>
        storageService.uploadImage(
          { buffer: Buffer.from('big'), mimetype: 'image/png', size: 6 * 1024 * 1024 },
          'hotels/test'
        ),
      (err) => err.statusCode === 400
    );

    // Simulate Cloudinary upload_stream failure
    storageService.setCloudinaryClient({
      uploader: {
        upload_stream: (_opts, cb) =>
          new Writable({
            write(_chunk, _enc, done) {
              done();
            },
            final(done) {
              cb(new Error('Upstream timeout'));
              done();
            },
          }),
      },
    });

    await assert.rejects(
      () =>
        storageService.uploadImage(
          { buffer: Buffer.from('png'), mimetype: 'image/png', size: 3 },
          'hotels/test'
        ),
      (err) => err.statusCode === 502
    );
  });

  it('uploads, replaces, and deletes hotel images via Cloudinary and persists secure_url + public_id', async () => {
    process.env.STORAGE_PROVIDER = 'cloudinary';
    const uploadedCalls = [];
    const destroyedIds = [];
    let counter = 0;

    storageService.setCloudinaryClient({
      uploader: {
        upload_stream: (opts, cb) => {
          counter += 1;
          const idx = counter;
          uploadedCalls.push(opts.folder);
          return new Writable({
            write(_chunk, _enc, done) {
              done();
            },
            final(done) {
              cb(null, {
                secure_url: `https://res.cloudinary.com/blackwood-test/image/upload/v1/${opts.folder}/img_${idx}.png`,
                public_id: `${opts.folder}/img_${idx}`,
              });
              done();
            },
          });
        },
        destroy: async (publicId) => {
          destroyedIds.push(publicId);
          return { result: 'ok' };
        },
      },
    });

    // 1. Upload image to hotel-specific folder
    const uploadForm = new FormData();
    uploadForm.append(
      'images',
      new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
      'lobby.png'
    );

    const upRes = await fetch(`${baseUrl}/hotels/${hotelId}/images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: uploadForm,
    });
    const upJson = await upRes.json();
    assert.equal(upRes.status, 200);
    assert.equal(uploadedCalls[0], `blackwood/hotels/${hotelId}`);
    assert.equal(upJson.data.imageAssets.length, 1);
    assert.equal(upJson.data.imageAssets[0].provider, 'cloudinary');
    const firstPublicId = upJson.data.imageAssets[0].publicId;
    assert.equal(firstPublicId, `blackwood/hotels/${hotelId}/img_1`);

    // 2. Unauthorized owner cannot replace or delete
    const unauthDel = await fetch(`${baseUrl}/hotels/${hotelId}/images`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${otherOwnerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ publicId: firstPublicId }),
    });
    assert.equal(unauthDel.status, 403);

    // 3. Replace target image
    const replaceForm = new FormData();
    replaceForm.append('targetPublicId', firstPublicId);
    replaceForm.append(
      'images',
      new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
      'penthouse.png'
    );

    const repRes = await fetch(`${baseUrl}/hotels/${hotelId}/images`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: replaceForm,
    });
    const repJson = await repRes.json();
    assert.equal(repRes.status, 200);
    assert.equal(repJson.data.deletedCount, 1);
    assert.equal(destroyedIds[0], firstPublicId);
    const secondPublicId = repJson.data.imageAssets[0].publicId;
    assert.equal(secondPublicId, `blackwood/hotels/${hotelId}/img_2`);

    // 4. Delete image
    const delRes = await fetch(`${baseUrl}/hotels/${hotelId}/images`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ publicId: secondPublicId }),
    });
    const delJson = await delRes.json();
    assert.equal(delRes.status, 200);
    assert.equal(destroyedIds[1], secondPublicId);
    assert.equal(delJson.data.images.length, 0);
    assert.equal(delJson.data.imageAssets.length, 0);
  });
});
