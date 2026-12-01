// SPDX-License-Identifier: GPL-3.0-only
// Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage. See NOTICE.
'use strict';
// Lights' coding read (apps/p96_lights/coding.js): reads only, every read kept, and the QR codes carry it whole.
const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const C = require('../apps/p96_lights/coding');
const QR = require('../lib/qr');

// a car: the body controller answers its SVK and three records, the left headlight one record, the right is absent
function fakeDiag(asked) {
    return {
        async physical(addr, sid, data) {
            asked.push([addr, sid]);
            const did = (data[0] << 8) | data[1];
            if (addr === 0x44) throw new Error('no answer');
            if (did === 0xF101) return [0x62, 0xF1, 0x01, 0x01, 0x02, 0x03];
            const have = addr === 0x40 ? [0x3000, 0x3105, 0x37FE] : addr === 0x43 ? [0x3010] : [];
            if (have.indexOf(did) >= 0) return [0x62, data[0], data[1]].concat(Array.from({ length: 40 }, (_, i) => (did + i) & 255));
            return [0x7F, 0x22, 0x31];
        },
    };
}

test('the read asks nothing but ReadDataByIdentifier, and keeps every record that answers', async () => {
    const asked = [];
    const r = C.reader(fakeDiag(asked));
    const dump = await r.run();
    assert.ok(asked.every((a) => a[1] === 0x22), 'only service 22');
    assert.deepStrictEqual(Object.keys(dump.units['40'].records), ['3000', '3105', '37FE']);
    assert.deepStrictEqual(Object.keys(dump.units['43'].records), ['3010']);
    assert.strictEqual(dump.units['44'].missing, true, 'a unit without an SVK answer is not scanned');
    assert.strictEqual(asked.filter((a) => a[0] === 0x44).length, 1);
    assert.strictEqual(dump.complete, true);
    assert.strictEqual(r.state.found, 4);
});

test('every read is saved as its own file and none is overwritten', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p96cod-'));
    const dump = await C.reader(fakeDiag([])).run();
    const a = C.saveDump(dir, dump), b = C.saveDump(dir, dump);
    assert.ok(a && b && a !== b);
    assert.strictEqual(C.listDumps(dir).length, 2);
    assert.strictEqual(C.listDumps(dir)[0].found, 4);
});

test('the QR codes fit and join back into the same text', async () => {
    const dump = await C.reader(fakeDiag([])).run();
    // a bigger read, as a real body controller gives
    for (let i = 0; i < 300; i++) dump.units['40'].records[(0x3200 + i).toString(16).toUpperCase()] = Buffer.from(Array.from({ length: 120 }, (_, k) => (i * 7 + k * 13) & 255)).toString('hex').toUpperCase();
    const codes = C.codesOf(dump, 1200);
    assert.ok(codes.length > 1);
    codes.forEach((c) => QR.encode(c, { ecl: 'L', maxVersion: 30 }));      // throws when a code does not fit
    const parts = codes.map((c) => c.split('\n'));
    const crc = parts[0][0].split(' ')[2];
    const z = Buffer.from(parts.map((p) => p[1]).join(''), 'base64');
    assert.strictEqual(C.crc32(z), crc);
    assert.strictEqual(zlib.inflateRawSync(z).toString('utf8'), C.textOf(dump));
});
