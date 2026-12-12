// Run against a local Firestore emulator only. This file is intentionally outside *.test.cjs.
const { test, describe, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  test('Firestore authorization tests', { skip: 'FIRESTORE_EMULATOR_HOST is required; no production connection is attempted.' }, () => {});
} else {
  const address = new URL('http://' + process.env.FIRESTORE_EMULATOR_HOST);
  assert.ok(['127.0.0.1', 'localhost', '[::1]', '::1'].includes(address.hostname), 'Use a local emulator host.');
  const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
  const { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, deleteField, writeBatch, runTransaction } = require('firebase/firestore');
  const projectId = 'demo-donggu-streetlight';
  let env;
  const staff = () => env.authenticatedContext('inspector-a').firestore();
  const otherStaff = () => env.authenticatedContext('inspector-b').firestore();
  const admin = () => env.authenticatedContext('admin').firestore();
  const anonymous = () => env.unauthenticatedContext().firestore();
  const inspection = (extra = {}) => ({
    lightId: 'p1', code: '산수동 1', dong: '산수동', date: 1000,
    checks: { lamp: 'ok' }, faults: [], result: '정상', memo: '', inspector: 'inspector-a', ...extra
  });
  const photo = (extra = {}) => ({
    lightId: 'p1', code: '산수동 1', dong: '산수동', label: '전경', note: '',
    data: 'data:image/jpeg;base64,dGVzdA==', w: 100, h: 100, at: 1000, by: 'inspector-a', kind: 'inspection', ...extra
  });
  function inspectionDetails(id,record){return {schemaVersion:1,inspectionId:id,...Object.fromEntries(['lightId','date','inspector','checks','checkReasons','inspectionComplete','readings','result'].map(k=>[k,record[k]]))};}
  function inspectionMeasurements(id,record){return {schemaVersion:1,inspectionId:id,...Object.fromEntries(['lightId','date','inspector','readings'].map(k=>[k,record[k]]))};}
  function typedInspectionWrite(client,id,record,detailPatch={}){const batch=writeBatch(client),detail={...inspectionDetails(id,record),...detailPatch};batch.set(doc(client,'inspections/'+id),record);batch.set(doc(client,'inspectionDetails/'+id),detail);if(detail.readings?.length)batch.set(doc(client,'inspectionMeasurements/'+id),inspectionMeasurements(id,detail));return batch.commit();}
  const fieldLight = (extra = {}) => ({
    code: '산수동 2', dong: '산수동', kind: '보안등', num: '2', road: null, main: null, sub: null,
    poleNo: null, address: '현장 등록', lampType: '', status: '정상', lastInspected: null,
    reg: '미등록', foundAt: 1000, foundBy: 'inspector-a', updatedAt: 1000, lat: 35.15, lng: 126.92, ...extra
  });
  const citizen = (extra = {}) => ({ issue: '불이 꺼져 있어요', desc: '', imported: false, at: 1000, ...extra });
  const lighting = (extra = {}) => ({ schemaVersion: 1, kind: 'source', label: '인접 공원 조명', category: 'other_public', operator: '다른 관리기관',
    lat: 35.15, lng: 126.92, radius: 20, strength: 'medium', status: 'on', level: 'unknown', schedule: 'hours',
    startMinute: 1080, endMinute: 360, observedAt: 1000, validDays: 90, nightConfirmed: true, lux: null, instrument: '',
    note: '', linkedLightId: '', distinct: true, removed: false, createdAt: 1000, createdBy: 'inspector-a',
    updatedAt: 1000, updatedBy: 'inspector-a', revision: 1, operationId: 'lighting-create', ...extra });
  function lightingWrite(client, recordId, record, receiptPatch = {}) {
    const receipt = { schemaVersion: 1, recordId, by: record.updatedBy, at: record.updatedAt, revision: record.revision, requestHash: 'a'.repeat(64), ...receiptPatch };
    const batch = writeBatch(client);
    batch.set(doc(client, 'lightingContext/' + recordId), record);
    batch.set(doc(client, 'lightingOperations/' + record.operationId), receipt);
    return batch.commit();
  }
  const lightingArea = (extra = {}) => ({ schemaVersion: 1, label: '산림 내부 검토 제외', effect: 'exclude', reason: 'mountain', note: '관리자가 지정한 범위',
    shape: 'circle', lat: 35.15, lng: 126.92, radius: 30, vertices: [], disabled: false,
    createdAt: 1000, createdBy: 'admin', updatedAt: 1000, updatedBy: 'admin', revision: 1, operationId: 'area-create', ...extra });
  const areaReceipt = (id, record, patch = {}) => ({ schemaVersion: 1, recordId: id, by: record.updatedBy, at: record.updatedAt,
    revision: record.revision, requestHash: 'a'.repeat(64), snapshot: record, ...patch });
  function areaWrite(client, id, record, receiptPatch = {}) {
    const batch = writeBatch(client);
    batch.set(doc(client, 'lightingAreas/' + id), record);
    batch.set(doc(client, 'lightingAreaOperations/' + record.operationId), areaReceipt(id, record, receiptPatch));
    return batch.commit();
  }
  async function seed(records) {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const batch = writeBatch(db);
      for (const [key, value] of Object.entries(records)) batch.set(doc(db, key), value);
      await batch.commit();
    });
  }

  describe('Firestore role and evidence boundaries', () => {
    before(async () => {
      env = await initializeTestEnvironment({
        projectId,
        firestore: {
          host: address.hostname, port: Number(address.port || 8080),
          rules: fs.readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8')
        }
      });
    });
    beforeEach(async () => {
      await env.clearFirestore();
      await seed({
        'roles/admin': { role: 'admin' },
        'roles/inspector-a': { role: 'inspector' },
        'roles/inspector-b': { role: 'inspector' },
        'meta/setup': { by: 'admin', at: 1 }
      });
    });
    after(async () => { if (env) await env.cleanup(); });

    test('staff can create the first registry status patch, plate record and own location suggestion', async () => {
      const db = staff();
      await assertFails(setDoc(doc(db, 'lights/p1'), { status: '고장', updatedAt: 1000 }), 'a status needs the inspection that found it');
      await assertSucceeds(setDoc(doc(db, 'lights/p1'), { status: '고장', lastInspected: 1000, statusAt: 1000, updatedAt: 1000 }));
      await assertSucceeds(updateDoc(doc(db, 'lights/p1'), { code: '산수동 1', plateFixed: true, plateFixedAt: 1000, num: '1' }));
      await assertSucceeds(updateDoc(doc(db, 'lights/p1'), { posSuggest: { lat: 35.15, lng: 126.92, by: 'inspector-a', at: 1000 } }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { posSuggest: { lat: 35.15, lng: 126.92, by: 'inspector-b' } }));
    });

    test('registry creation cannot bypass protected fields or bootstrap an approved registration', async () => {
      const db = staff();
      for (const extra of [{ lat: 35.15 }, { removed: true }, { lampType: 'LED' }, { edits: [] }, { reg: '대장반영' }]) {
        await assertFails(setDoc(doc(db, 'lights/p1'), { status: '정상', updatedAt: 1000, ...extra }));
      }
      await assertFails(setDoc(doc(db, 'lights/p2'), fieldLight()));
      await assertFails(setDoc(doc(db, 'lights/np-wrong-owner'), fieldLight({ foundBy: 'inspector-b' })));
    });

    test('field registration works in its namespace but later registry approval and metadata edits require admin', async () => {
      const db = staff();
      await assertSucceeds(setDoc(doc(db, 'lights/np-field-1'), fieldLight({ noPlate: true })));
      await assertFails(updateDoc(doc(db, 'lights/np-field-1'), { reg: '대장반영' }));
      await assertFails(updateDoc(doc(db, 'lights/np-field-1'), { lat: 35.16 }));
      await assertSucceeds(updateDoc(doc(admin(), 'lights/np-field-1'), { reg: '대장반영', lat: 35.16 }));
    });

    test('operational updates preserve admin metadata, including another inspector location suggestion', async () => {
      await seed({ 'lights/p1': {
        status: '정상', updatedAt: 1, lat: 35.15, removed: false, edits: [{ at: 1, by: 'admin' }],
        posSuggest: { lat: 35.16, lng: 126.92, by: 'inspector-b' }, redoNote: '다시 확인',
        photo: 'data:image/jpeg;base64,dGVzdA=='
      } });
      const db = staff();
      await assertFails(updateDoc(doc(db, 'lights/p1'), { status: '고장', updatedAt: 1000, redoNote: null }), 'no status change without an inspection');
      await assertSucceeds(updateDoc(doc(db, 'lights/p1'), { status: '고장', lastInspected: 1000, statusAt: 1000, updatedAt: 1000, redoNote: null }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { lat: 35.18 }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { removed: true }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { edits: [] }));
      await assertFails(setDoc(doc(db, 'lights/p1'), { status: '정상', updatedAt: 2000 }));
      await assertFails(deleteDoc(doc(db, 'lights/p1')));
      await assertSucceeds(updateDoc(doc(admin(), 'lights/p1'), { posSuggest: null }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { status: '수리중', updatedAt: 2000 }));
      await assertSucceeds(updateDoc(doc(db, 'lights/p1'), { status: '수리중', lastInspected: 2000, statusAt: 2000, lastResult: '수리중', updatedAt: 2000 }));
    });

    test('inspection creation requires its author and cannot carry review or redo authority', async () => {
      const db = staff();
      await assertSucceeds(setDoc(doc(db, 'inspections/valid'), inspection()));
      await assertSucceeds(setDoc(doc(db, 'inspections/patrol'), inspection({ patrol: true })));
      await assertFails(setDoc(doc(db, 'inspections/other-author'), inspection({ inspector: 'inspector-b' })));
      for (const extra of [{ reviewedAt: 1 }, { reviewedBy: 'admin' }, { redo: false }, { redoBy: 'admin' }, { redoNote: '' }, { redoAt: 1 }]) {
        await assertFails(setDoc(doc(db, 'inspections/forged'), inspection(extra)));
      }
    });

    test('inspection retries are idempotent and cannot replace saved or reviewed evidence', async () => {
      const db = staff(), ref = doc(db, 'inspections/saved');
      const record = inspection();
      await assertSucceeds(setDoc(ref, record));
      await assertSucceeds(setDoc(ref, record));
      await assertFails(updateDoc(ref, { result: '고장' }));
      await assertFails(updateDoc(doc(otherStaff(), 'inspections/saved'), { memo: '바꿈' }));
      await assertSucceeds(updateDoc(doc(admin(), 'inspections/saved'), { reviewedAt: 2000, reviewedBy: 'admin', redo: true }));
      // Merge retries retain review fields that were added after the original commit.
      await assertSucceeds(setDoc(ref, record, { merge: true }));
      await assertFails(setDoc(ref, record));
      await assertFails(updateDoc(ref, { result: '고장', checks: { lamp: 'bad' } }));
      await assertFails(updateDoc(ref, { reviewedBy: 'inspector-a' }));
      await assertFails(updateDoc(ref, { redo: false }));
      const saved = await getDoc(ref);
      assert.equal(saved.data().reviewedAt, 2000);
      assert.equal(saved.data().result, '정상');
    });

    test('six evidence photos, inspection and first light patch can commit in one batch', async () => {
      const db = staff(), batch = writeBatch(db);
      const thumbs = [];
      for (let index = 0; index < 6; index++) {
        const id = 'batch-photo-' + index;
        thumbs.push({ id, label: '전경', t: 'data:image/jpeg;base64,dGVzdA==' });
        batch.set(doc(db, 'photos/' + id), photo({ inspId: 'batch-inspection' }));
      }
      batch.set(doc(db, 'inspections/batch-inspection'), inspection({ thumbs, photoN: 6 }));
      batch.set(doc(db, 'lights/p1'), { status: '정상', lastInspected: 1000, lastResult: '정상', redoNote: null, updatedAt: 1000 });
      await assertSucceeds(batch.commit());
      await assertSucceeds(updateDoc(doc(admin(),'inspections/batch-inspection'),{reviewedBy:'admin',reviewedAt:2000}));
      const retry=writeBatch(db);
      for(let index=0;index<6;index++)retry.set(doc(db,'photos/batch-photo-'+index),photo({inspId:'batch-inspection'}),{merge:true});
      retry.set(doc(db,'inspections/batch-inspection'),inspection({thumbs,photoN:6}),{merge:true});
      await assertSucceeds(retry.commit());
    });

    test('photo author cannot replace evidence and legacy initial inspection linking remains available', async () => {
      const db = staff(), ref = doc(db, 'photos/legacy');
      await assertSucceeds(setDoc(doc(db, 'inspections/photo-owner'), inspection()));
      await assertSucceeds(setDoc(ref, photo()));
      await assertFails(setDoc(doc(db, 'photos/forged-owner'), photo({ by: 'inspector-b' })));
      await assertFails(updateDoc(doc(otherStaff(), 'photos/legacy'), { inspId: 'photo-owner' }));
      await assertFails(updateDoc(ref, { data: 'changed' }));
      await assertSucceeds(updateDoc(ref, { inspId: 'photo-owner' }));
      await assertSucceeds(setDoc(ref, photo({ inspId: 'photo-owner' })));
      await assertFails(updateDoc(ref, { inspId: 'another-inspection' }));
      await assertSucceeds(setDoc(doc(db, 'photos/representative'), photo({ kind: 'rep' })));
    });

    test('photo linking cannot target another author, another light or a reviewed inspection', async () => {
      await seed({
        'inspections/other-author': inspection({ inspector: 'inspector-b' }),
        'inspections/other-light': inspection({ lightId: 'p2' }),
        'inspections/reviewed': inspection({ reviewedAt: 2000, reviewedBy: 'admin' })
      });
      const db = staff();
      await assertSucceeds(setDoc(doc(db, 'photos/unlinked'), photo()));
      for (const inspId of ['other-author', 'other-light', 'reviewed', 'missing']) {
        await assertFails(updateDoc(doc(db, 'photos/unlinked'), { inspId }));
        await assertFails(setDoc(doc(db, 'photos/invalid-link'), photo({ inspId })));
      }
    });

    test('public direct intake is closed even for a well-formed report, and residents cannot access originals', async () => {
      const db=anonymous(),now=Date.now(),id='qr-'+'a'.repeat(24);
      const good={schemaVersion:1,receipt:'R261105-1A2B3C4D',code:'산수동 642',lightId:'',issue:'불이 꺼져 있어요',desc:'마트 앞',lat:35.146,lng:126.923,acc:12,photo:'data:image/jpeg;base64,dGVzdA==',contact:'010-0000-0000',consent:true,consentDays:90,imported:false,at:now,privacyExpiresAt:now+90*86400000};
      await assertFails(setDoc(doc(db,'citizen_reports/'+id),good));
      await assertFails(setDoc(doc(admin(),'citizen_reports/'+id),good));
      await assertFails(setDoc(doc(db,'citizen_reports/'+id),good),'the same report cannot be written twice');
      await assertFails(getDoc(doc(db,'citizen_reports/'+id)));
      const bad=[{imported:true},{issue:'<b>아무거나</b>'},{lat:37.5,lng:127},{photo:'https://tracker.example/x.gif'},{photo:'data:image/jpeg;base64,'+'A'.repeat(230000)},{desc:'x'.repeat(501)},{contact:'010',consent:false},{at:now-3600000},{privacyExpiresAt:now+20*365*86400000},{role:'admin'},{receipt:'anything'}];
      for(const [i,extra] of bad.entries())await assertFails(setDoc(doc(db,'citizen_reports/qr-'+String(i).padStart(24,'b')),{...good,...extra}),JSON.stringify(extra).slice(0,60));
      await assertFails(setDoc(doc(db,'citizen_reports/direct'),good),'document ID shape is fixed');
      const {code,lightId,desc,lat,lng,acc,...nothingToFind}=good;await assertFails(setDoc(doc(db,'citizen_reports/qr-'+'c'.repeat(24)),nothingToFind),'some way to find the light is required');
      await assertFails(setDoc(doc(db,'citizen_reports/direct'),citizen({lightId:'p1'})));
      await seed({'citizen_reports/received':citizen({contact:'01012345678',consent:true})});
      await assertFails(getDoc(doc(db,'citizen_reports/received')));
      await assertFails(updateDoc(doc(db,'citizen_reports/received'),{imported:true}));
    });

    test('bootstrap is never open to arbitrary login accounts, even before setup exists', async()=>{
      await env.clearFirestore();
      for(const uid of ['first','racer'])await assertFails(setDoc(doc(env.authenticatedContext(uid).firestore(),'roles/'+uid),{role:'admin'}));
      await assertFails(setDoc(doc(env.authenticatedContext('first').firestore(),'meta/setup'),{by:'first'}));
    });

    test('staff cannot mutate or hide raw reports, but atomic import clears PII and links the real report',async()=>{
      await seed({'citizen_reports/raw':citizen({contact:'01012345678',consent:true,photo:'data:image/jpeg;base64,dGVzdA=='})});
      const db=staff(),raw=doc(db,'citizen_reports/raw');
      await assertFails(updateDoc(raw,{desc:'changed'}));
      await assertFails(deleteDoc(raw));
      await assertFails(updateDoc(raw,{imported:true,importedAt:2000,importedBy:'inspector-a',reportId:'missing',contact:deleteField(),photo:deleteField()}));
      const copied={ext:'raw',issue:'불이 꺼져 있어요',desc:'',contact:'01012345678',photo:'data:image/jpeg;base64,dGVzdA==',status:'접수'};
      const fake=writeBatch(db);fake.set(doc(db,'reports/forged'),{...copied,desc:'changed'});fake.update(raw,{imported:true,importedAt:2000,importedBy:'inspector-a',reportId:'forged',contact:deleteField(),photo:deleteField()});await assertFails(fake.commit());
      const batch=writeBatch(db);batch.set(doc(db,'reports/imported'),copied);batch.update(raw,{imported:true,importedAt:2000,importedBy:'inspector-a',reportId:'imported',contact:deleteField(),photo:deleteField()});await assertSucceeds(batch.commit());
      assert.equal((await getDoc(raw)).data().contact,undefined);
    });

    test('inspection types and all evidence references are validated before creation and review',async()=>{
      const db=staff();
      for(const thumbs of ['broken',[null],[{id:'missing',label:'전경',t:'data:image/jpeg;base64,dGVzdA=='}]])await assertFails(setDoc(doc(db,'inspections/malformed'),inspection({thumbs})));
      // Existing legacy broken links cannot be approved; no late-bound unlinked photo can help.
      await seed({'inspections/legacy-link':inspection({thumbs:[{id:'later',t:'data:image/jpeg;base64,dGVzdA=='}]})});
      await assertFails(updateDoc(doc(admin(),'inspections/legacy-link'),{reviewedBy:'admin',reviewedAt:2000}));
      await assertSucceeds(setDoc(doc(db,'photos/later'),photo({kind:'rep'})));
      await assertFails(updateDoc(doc(admin(),'inspections/legacy-link'),{reviewedBy:'admin',reviewedAt:2000}));
      await assertSucceeds(updateDoc(doc(db,'photos/later'),{inspId:'legacy-link'}));
      await assertSucceeds(updateDoc(doc(admin(),'inspections/legacy-link'),{reviewedBy:'admin',reviewedAt:2000}));
    });

    test('inspection timestamps never go backwards except an explicit new admin restore',async()=>{
      await seed({'lights/p1':{status:'고장',lastInspected:2000}});
      for(const db of [staff(),admin()])await assertFails(updateDoc(doc(db,'lights/p1'),{status:'정상',lastInspected:1000}));
      await assertSucceeds(updateDoc(doc(admin(),'lights/p1'),{status:'정상',lastInspected:1000,restoredAt:3000,restoredBy:'admin'}));
      await assertFails(updateDoc(doc(admin(),'lights/p1'),{lastInspected:500,restoredAt:3000,restoredBy:'admin'}));
    });

    test('join requests belong to the user and only an admin can approve with a staff role',async()=>{
      const outsider=env.authenticatedContext('joiner',{email:'joiner@example.invalid'}).firestore();
      await assertSucceeds(setDoc(doc(outsider,'joinRequests/joiner'),{uid:'joiner',email:'joiner@example.invalid',name:'신청자',message:'현장 업무',status:'pending',createdAt:1000,updatedAt:1000}));
      await assertFails(updateDoc(doc(outsider,'joinRequests/joiner'),{status:'approved'}));
      await assertFails(updateDoc(doc(staff(),'joinRequests/joiner'),{status:'approved'}));
      const db=admin(),batch=writeBatch(db);batch.set(doc(db,'roles/joiner'),{role:'inspector'});batch.update(doc(db,'joinRequests/joiner'),{status:'approved',reviewedBy:'admin',reviewedAt:2000,updatedAt:2000});await assertSucceeds(batch.commit());
      for(const db of [outsider,staff(),admin()])await assertFails(setDoc(doc(db,'auditEvents/fake'),{by:'admin',action:'fake'}));
    });

    test('work orders enforce assignment, immutable identity, evidence and admin verification',async()=>{
      const manager=admin(),db=staff();
      const work={schemaVersion:1,lightId:'p1',code:'산수동 1',dong:'산수동',title:'수리',description:'',type:'수리',priority:'보통',status:'assigned',assignedTo:'inspector-a',dueAt:0,createdAt:1000,createdBy:'admin',updatedAt:1000,updatedBy:'admin',revision:1,reportIds:[],inspectionIds:[],beforePhotos:[],afterPhotos:[],completionNote:'',verificationNote:'',parts:[],costTotal:0,measurements:[],stockApplied:{}};
      await assertSucceeds(setDoc(doc(manager,'workOrders/work'),work));
      await assertFails(updateDoc(doc(otherStaff(),'workOrders/work'),{status:'in_progress',revision:2,updatedAt:2000,updatedBy:'inspector-b'}));
      await assertSucceeds(updateDoc(doc(db,'workOrders/work'),{status:'in_progress',revision:2,updatedAt:2000,updatedBy:'inspector-a'}));
      await assertFails(updateDoc(doc(db,'workOrders/work'),{revision:3,stockApplied:{item:1}}));
      await assertFails(updateDoc(doc(manager,'workOrders/work'),{revision:3,updatedBy:'admin',stockApplied:{item:1}}));
      await assertFails(updateDoc(doc(db,'workOrders/work'),{lightId:'p2',revision:3,updatedAt:3000}));
      await assertFails(updateDoc(doc(db,'workOrders/work'),{status:'completed',revision:3,updatedAt:3000,completedBy:'inspector-a',completedAt:3000}));
      const batch=writeBatch(db);batch.set(doc(db,'photos/work-after'),photo({kind:'work',workId:'work'}));batch.update(doc(db,'workOrders/work'),{status:'completed',revision:3,updatedAt:3000,completedBy:'inspector-a',completedAt:3000,afterPhotos:['work-after']});batch.set(doc(db,'workEvents/complete'),{workId:'work',lightId:'p1',fromStatus:'in_progress',toStatus:'completed',type:'complete',note:'수리 완료',at:3000,by:'inspector-a',revision:3});await assertSucceeds(batch.commit());
      await assertFails(updateDoc(doc(db,'workOrders/work'),{status:'verified',revision:4,updatedAt:4000,verifiedBy:'inspector-a',verifiedAt:4000}));
      await assertSucceeds(updateDoc(doc(manager,'workOrders/work'),{status:'verified',revision:4,updatedAt:4000,updatedBy:'admin',verifiedBy:'admin',verifiedAt:4000}));
      await assertFails(updateDoc(doc(manager,'workEvents/complete'),{note:'rewritten'}));
    });

    for(const modern of [false,true]) test((modern?'v61: ':'legacy: ')+'maximum supported work verification atomically handles 12 evidence photos, 10 inventory items and 20 reports',async()=>{
      const manager=admin(),db=staff(),workId='large-work';
      const beforePhotos=Array.from({length:6},(_,i)=>'before-'+i),afterPhotos=Array.from({length:6},(_,i)=>'after-'+i);
      const reportIds=Array.from({length:20},(_,i)=>'report-'+i),itemIds=Array.from({length:10},(_,i)=>'item-'+i);
      const work={...(modern?{workflowVersion:2,acknowledgedAt:0,acknowledgedBy:'',hold:null,diagnosis:'',repairAction:''}:{}),schemaVersion:1,lightId:'p1',code:'산수동 1',dong:'산수동',title:'여러 자재 수리',description:'',type:'수리',priority:'보통',status:'assigned',assignedTo:'inspector-a',dueAt:0,createdAt:1000,createdBy:'admin',updatedAt:1000,updatedBy:'admin',revision:1,reportIds,inspectionIds:[],beforePhotos,afterPhotos:[],completionNote:'',verificationNote:'',parts:itemIds.map(inventoryId=>({name:inventoryId,qty:1,unitCost:100,inventoryId})),costTotal:1000,accountedCost:0,measurements:[],stockApplied:{}};
      await seed(Object.fromEntries([
        ['lights/p1',{status:'고장',lastInspected:1000,updatedAt:1000}],
        ...reportIds.map(id=>['reports/'+id,{lightId:'p1',status:'접수',contact:'private'}]),
        ...itemIds.map(id=>['inventory/'+id,{name:id,unit:'개',quantity:20,unitCost:100,revision:1,updatedAt:1000,updatedBy:'admin'}])
      ]));
      const create=writeBatch(manager);create.set(doc(manager,'workOrders/'+workId),work);
      for(const id of beforePhotos)create.set(doc(manager,'photos/'+id),photo({kind:'work',workId,by:'admin'}));
      create.set(doc(manager,'workEvents/large-create'),{workId,lightId:'p1',fromStatus:'',toStatus:'assigned',type:'created',note:'',at:1000,by:'admin',revision:1,createdAt:1000,costTotal:1000,costDelta:0});await assertSucceeds(create.commit());
      await assertSucceeds(updateDoc(doc(db,'workOrders/'+workId),{status:'in_progress',revision:2,updatedAt:2000,updatedBy:'inspector-a'}));
      const complete=writeBatch(db);
      for(const id of afterPhotos)complete.set(doc(db,'photos/'+id),photo({kind:'work',workId}));
      complete.update(doc(db,'workOrders/'+workId),{...(modern?{diagnosis:'lamp',repairAction:'replace'}:{}),status:'completed',revision:3,updatedAt:3000,completedBy:'inspector-a',completedAt:3000,afterPhotos});
      complete.set(doc(db,'workEvents/large-complete'),{workId,lightId:'p1',fromStatus:'in_progress',toStatus:'completed',type:'transition',note:'',at:3000,by:'inspector-a',revision:3,createdAt:1000,costTotal:1000,costDelta:0});await assertSucceeds(complete.commit());
      await assertSucceeds(runTransaction(manager,async transaction=>{
        const paths=['workOrders/'+workId,'workEvents/large-verify','lights/p1',...beforePhotos.concat(afterPhotos).map(id=>'photos/'+id),...itemIds.map(id=>'inventory/'+id),...reportIds.map(id=>'reports/'+id)];
        const records=new Map();for(const key of paths)records.set(key,(await transaction.get(doc(manager,key))).data());
        assert.equal(records.get('workEvents/large-verify'),undefined);
        for(const id of beforePhotos.concat(afterPhotos))assert.equal(records.get('photos/'+id).workId,workId);
        for(const id of itemIds){transaction.update(doc(manager,'inventory/'+id),{quantity:19,revision:2,updatedAt:4000,updatedBy:'admin'});transaction.set(doc(manager,'inventoryMoves/large-verify-'+id),{itemId:id,delta:-1,reason:'작업 검수',at:4000,by:'admin',revision:2,workId});}
        for(const id of reportIds)transaction.update(doc(manager,'reports/'+id),{status:'완료',contact:'',resolvedAt:4000,resolvedBy:'admin',workId});
        transaction.update(doc(manager,'lights/p1'),{status:'정상',updatedAt:4000,lastRepairedAt:4000,lastWorkId:workId});
        transaction.update(doc(manager,'workOrders/'+workId),{status:'verified',revision:4,updatedAt:4000,updatedBy:'admin',verifiedBy:'admin',verifiedAt:4000,accountedCost:1000,stockApplied:Object.fromEntries(itemIds.map(id=>[id,1]))});
        transaction.set(doc(manager,'workEvents/large-verify'),{workId,lightId:'p1',fromStatus:'completed',toStatus:'verified',type:'transition',note:'',at:4000,by:'admin',revision:4,createdAt:1000,costTotal:1000,costDelta:1000});
      }));
      assert.equal((await getDoc(doc(manager,'inventory/item-9'))).data().quantity,19);
      assert.equal((await getDoc(doc(manager,'reports/report-19'))).data().status,'완료');
    });

    test('accounted costs change only at admin verification and event snapshots preserve exact historical deltas',async()=>{
      const manager=admin(),db=staff(),workId='cost-work';
      const work={schemaVersion:1,lightId:'p1',code:'산수동 1',dong:'산수동',title:'수리',description:'',type:'수리',priority:'보통',status:'completed',assignedTo:'inspector-a',dueAt:0,createdAt:1000,createdBy:'admin',updatedAt:3000,updatedBy:'inspector-a',revision:3,reportIds:[],inspectionIds:[],beforePhotos:[],afterPhotos:['cost-photo'],completionNote:'완료',completedAt:3000,completedBy:'inspector-a',verificationNote:'',parts:[],costTotal:100,accountedCost:0,measurements:[],stockApplied:{}};
      await seed({'workOrders/cost-work':work,'photos/cost-photo':photo({kind:'work',workId})});
      await assertFails(updateDoc(doc(db,'workOrders/'+workId),{accountedCost:100,revision:4}));
      await assertFails(updateDoc(doc(manager,'workOrders/'+workId),{accountedCost:100,revision:4,updatedBy:'admin'}));
      function change(actor,id,old,target,patch={},eventPatch={}){
        const client=actor==='admin'?manager:db,revision=old.revision+1,at=revision*1000;
        const next={...old,...patch,status:target,revision,updatedAt:at,updatedBy:actor};
        if(target==='verified'){next.verifiedBy=actor;next.verifiedAt=at;}
        if(target==='completed'){next.completedBy=actor;next.completedAt=at;}
        const event={workId,lightId:'p1',fromStatus:old.status,toStatus:target,type:'transition',note:'',at,by:actor,revision,createdAt:1000,costTotal:next.costTotal,costDelta:target==='verified'?next.costTotal-(old.accountedCost||0):0,...eventPatch};
        const batch=writeBatch(client);batch.set(doc(client,'workOrders/'+workId),next);batch.set(doc(client,'workEvents/'+id),event);
        return {next,event,commit:()=>batch.commit()};
      }
      await assertFails(change('admin','wrong-account',work,'verified',{accountedCost:99}).commit());
      for(const invalid of [{createdAt:999},{costTotal:101},{costDelta:99},{costDelta:'100'},{fromStatus:'assigned'}])await assertFails(change('admin','invalid-event',work,'verified',{accountedCost:100},invalid).commit());
      const first=change('admin','first-verify',work,'verified',{accountedCost:100});await assertSucceeds(first.commit());
      for(const client of [manager,db])await assertFails(setDoc(doc(client,'workEvents/duplicate'),{...first.event,by:client===manager?'admin':'inspector-a',costDelta:0}));
      await assertFails(change('admin','erase-accounted-cost',first.next,'assigned',{accountedCost:0}).commit());
      const reopen=change('admin','reopen',first.next,'assigned');await assertSucceeds(reopen.commit());
      await assertFails(change('inspector-a','forged-start',reopen.next,'in_progress',{}, {costDelta:1}).commit());
      const start=change('inspector-a','start',reopen.next,'in_progress');await assertSucceeds(start.commit());
      await assertFails(change('inspector-a','forged-completion',start.next,'completed',{costTotal:60,accountedCost:60}).commit());
      const done=change('inspector-a','complete-again',start.next,'completed',{costTotal:60});await assertSucceeds(done.commit());
      const second=change('admin','second-verify',done.next,'verified',{accountedCost:60});await assertSucceeds(second.commit());
      assert.equal((await getDoc(doc(manager,'workEvents/first-verify'))).data().costTotal,100);
      assert.equal((await getDoc(doc(manager,'workEvents/second-verify'))).data().costDelta,-40);
      assert.equal((await getDoc(doc(manager,'workOrders/'+workId))).data().accountedCost,60);
    });

    test('operations retention settings and inventory revisions are bounded and admin-only',async()=>{
      const value={schemaVersion:1,inspectionDays:180,privacyDays:3650,updatedAt:1000,updatedBy:'admin'};
      await assertSucceeds(setDoc(doc(admin(),'settings/operations'),value));
      await assertFails(updateDoc(doc(staff(),'settings/operations'),{privacyDays:1,updatedBy:'inspector-a'}));
      await assertFails(updateDoc(doc(admin(),'settings/operations'),{privacyDays:3651}));
      const stock={name:'전구',unit:'개',quantity:3,unitCost:10,revision:1,updatedAt:1000,updatedBy:'admin'};
      await assertSucceeds(setDoc(doc(admin(),'inventory/item'),stock));
      await assertFails(updateDoc(doc(admin(),'inventory/item'),{quantity:2}));
      await assertSucceeds(updateDoc(doc(admin(),'inventory/item'),{quantity:2,revision:2}));
    });

    test('lighting context and operation receipts are visible only to staff and require an atomic pair', async () => {
      const db = staff(), record = lighting();
      await assertFails(setDoc(doc(db, 'lightingContext/external'), record));
      await assertFails(setDoc(doc(admin(), 'lightingContext/external'), lighting({ createdBy: 'admin', updatedBy: 'admin' })));
      await assertSucceeds(lightingWrite(db, 'external', record));
      await assertSucceeds(getDoc(doc(otherStaff(), 'lightingContext/external')));
      for (const client of [anonymous(), env.authenticatedContext('outsider').firestore(), env.authenticatedContext('anonymous-user', { firebase: { sign_in_provider: 'anonymous' } }).firestore()]) {
        await assertFails(getDoc(doc(client, 'lightingContext/external')));
        await assertFails(getDoc(doc(client, 'lightingOperations/lighting-create')));
        await assertFails(lightingWrite(client, 'new-record', lighting({ operationId: 'outsider-create' })));
      }
      for (const client of [db, admin()]) await assertFails(deleteDoc(doc(client, 'lightingContext/external')));
    });

    test('가림·가설물 records use only their own categories and carry no lighting status, level, lux or registry link', async () => {
      const db = staff(), obstruction = (extra = {}) => lighting({ kind: 'obstruction', label: '공사 가림막', category: 'construction', operator: '', radius: 15, status: 'unknown', schedule: 'always', nightConfirmed: false, distinct: false, validDays: 180, ...extra });
      await assertSucceeds(lightingWrite(db, 'obstruction-ok', obstruction({ operationId: 'obstruction-ok' })));
      await assertSucceeds(lightingWrite(db, 'obstruction-wide', obstruction({ radius: 80, strength: 'high', category: 'tree', operationId: 'obstruction-wide' })));
      for (const [i, bad] of [{ category: 'other_public' }, { schedule: 'hours' }, { status: 'on' }, { level: 'dark' }, { lux: 3, instrument: '조도계' }, { linkedLightId: 'light-1' }, { radius: 81 }].entries())
        await assertFails(lightingWrite(db, 'obstruction-bad-' + i, obstruction({ ...bad, operationId: 'obstruction-bad-' + i })));
      await assertFails(lightingWrite(db, 'source-with-obstruction-category', lighting({ category: 'construction', operationId: 'source-bad-category' })));
    });

    test('lighting edits require ownership or admin while preserving creation metadata and strict revisions', async () => {
      await assertSucceeds(lightingWrite(staff(), 'external', lighting()));
      const edited = lighting({ operationId: 'lighting-edit', updatedAt: 2000, revision: 2, label: '확인한 명칭' });
      await assertFails(lightingWrite(otherStaff(), 'external', { ...edited, updatedBy: 'inspector-b' }));
      await assertFails(lightingWrite(staff(), 'external', { ...edited, revision: 3 }));
      await assertFails(lightingWrite(staff(), 'external', { ...edited, createdBy: 'inspector-b' }));
      await assertFails(lightingWrite(admin(), 'external', { ...edited, updatedBy: 'admin', createdBy: 'admin' }));
      await assertFails(lightingWrite(admin(), 'external', { ...edited, updatedBy: 'admin', createdAt: 500 }));
      await assertSucceeds(lightingWrite(admin(), 'external', { ...edited, updatedBy: 'admin' }));
      const removed = { ...edited, operationId: 'lighting-remove', updatedAt: 3000, revision: 3, removed: true };
      await assertSucceeds(lightingWrite(staff(), 'external', removed));
      assert.equal((await getDoc(doc(staff(), 'lightingContext/external'))).data().removed, true);
      // Even byte-identical direct overwrites must not bypass the receipt/revision protocol.
      await assertFails(setDoc(doc(staff(), 'lightingContext/external'), removed));
    });

    test('lighting schema bounds reject invalid coordinates, unchecked lux, future times and malformed schedules', async () => {
      const invalid = [{ label: '' }, { category: 'not-a-category' }, { lat: NaN }, { lng: 181 }, { radius: 81 },
        { kind: 'observation', radius: 31 }, { validDays: 0 }, { validDays: 366 }, { validDays: 1.5 },
        { schedule: 'hours', startMinute: 0, endMinute: 0 }, { startMinute: 1440 }, { nightConfirmed: 'yes' },
        { lux: 0, instrument: '' }, { lux: -1, instrument: '조도계' }, { lux: 200001, instrument: '조도계' },
        { observedAt: 301001 }, { observedAt: Date.now() + 600000 }, { updatedAt: Date.now() + 600000 },
        { note: 'x'.repeat(1001) }, { removed: true }, { unknownField: true }];
      for (let i = 0; i < invalid.length; i++) await assertFails(lightingWrite(staff(), 'invalid-' + i, lighting({ ...invalid[i], operationId: 'invalid-operation-' + i })));
      const zero = lighting({ kind: 'observation', category: 'field', lux: 0, instrument: '조도계', validDays: 30, operationId: 'zero-lux' });
      await assertSucceeds(lightingWrite(staff(), 'measured-zero', zero));
      await assertSucceeds(lightingWrite(staff(), 'unknown-hours', lighting({ schedule: 'unknown', startMinute: 0, endMinute: 0, operationId: 'unknown-hours' })));
      for (const id of ['prototype', 'constructor']) await assertFails(lightingWrite(staff(), id, lighting({ operationId: 'reserved-' + id })));
    });

    test('lighting receipts cannot be detached, forged, edited, deleted or reused for another revision', async () => {
      const db = staff(), record = lighting();
      const receipt = { schemaVersion: 1, recordId: 'external', by: 'inspector-a', at: 1000, revision: 1, requestHash: 'a'.repeat(64) };
      await assertFails(setDoc(doc(db, 'lightingOperations/detached'), receipt));
      for (const invalid of [{ by: 'inspector-b' }, { revision: 2 }, { at: 999 }, { recordId: 'different' }, { requestHash: 'not-a-hash' }, { extra: true }]) await assertFails(lightingWrite(db, 'external', record, invalid));
      await assertSucceeds(lightingWrite(db, 'external', record));
      for (const client of [db, admin()]) {
        await assertFails(updateDoc(doc(client, 'lightingOperations/lighting-create'), { requestHash: 'b'.repeat(64) }));
        await assertFails(deleteDoc(doc(client, 'lightingOperations/lighting-create')));
      }
      await assertFails(lightingWrite(db, 'external', { ...record, revision: 2, updatedAt: 2000 }));
      await assertFails(setDoc(doc(db, 'lightingOperations/detached'), { ...receipt, revision: 2 }));
    });

    test('actual lighting transactions deduplicate concurrent submissions and old retries after newer edits', async () => {
      const commands = require('../../app/lighting-commands.js'), client = staff();
      const adapter = { doc: key => doc(client, key), runTransaction: fn => runTransaction(client, fn) };
      const context = { db: adapter, fb: adapter, user: 'inspector-a', admin: false };
      const raw = lighting();
      const first = { id: 'actual-create', recordId: 'actual-record', actor: 'inspector-a', at: 1000, expectedRevision: 0, data: raw };
      const results = await Promise.all([commands.execute(first, context), commands.execute(first, context)]);
      assert.equal(results.filter(result => result.alreadyApplied).length, 1);
      const edited = { ...first, id: 'actual-edit', at: 2000, expectedRevision: 1, data: { ...raw, status: 'off' } };
      await commands.execute(edited, context);
      await commands.execute({ ...edited, id: 'actual-remove', at: 3000, expectedRevision: 2, data: { ...edited.data, removed: true } }, context);
      assert.equal((await commands.execute(first, context)).alreadyApplied, true);
      assert.equal((await commands.execute(edited, context)).alreadyApplied, true);
      const latest = (await getDoc(doc(client, 'lightingContext/actual-record'))).data();
      assert.equal(latest.removed, true); assert.equal(latest.status, 'off'); assert.equal(latest.revision, 3);
      await assert.rejects(commands.execute({ ...edited, data: { ...raw, label: '다른 요청' } }, context), { code: 'conflict' });
      await assert.rejects(commands.execute({ ...edited, id: 'stale-update' }, context), { code: 'conflict' });
    });

    test('screening areas require an administrator and atomic complete snapshots but remain readable by staff', async () => {
      const manager = admin(), record = lightingArea();
      await assertFails(setDoc(doc(manager, 'lightingAreas/mountain'), record));
      await assertFails(areaWrite(staff(), 'mountain', { ...record, createdBy: 'inspector-a', updatedBy: 'inspector-a' }));
      await assertSucceeds(areaWrite(manager, 'mountain', record));
      await assertSucceeds(getDoc(doc(staff(), 'lightingAreas/mountain')));
      await assertSucceeds(getDoc(doc(otherStaff(), 'lightingAreaOperations/area-create')));
      for (const client of [anonymous(), env.authenticatedContext('outsider').firestore()]) {
        await assertFails(getDoc(doc(client, 'lightingAreas/mountain')));
        await assertFails(getDoc(doc(client, 'lightingAreaOperations/area-create')));
        await assertFails(areaWrite(client, 'forged', lightingArea({ operationId: 'area-forged' })));
      }
      await assertFails(areaWrite(staff(), 'mountain', lightingArea({ operationId: 'staff-area-edit', revision: 2, updatedAt: 2000, updatedBy: 'inspector-a', disabled: true })));
      for (const client of [manager, staff()]) await assertFails(deleteDoc(doc(client, 'lightingAreas/mountain')));
    });

    test('area disable and reapply preserve creation, monotonic revisions and each historical full snapshot', async () => {
      const manager = admin(), initial = lightingArea();
      await assertFails(areaWrite(manager, 'born-disabled', lightingArea({ disabled: true, operationId: 'area-born-disabled' })));
      await assertSucceeds(areaWrite(manager, 'mountain', initial));
      const disabled = lightingArea({ disabled: true, revision: 2, updatedAt: 2000, operationId: 'area-disable' });
      for (const patch of [{ revision: 3 }, { createdBy: 'someone' }, { createdAt: 900 }, { updatedBy: 'inspector-a' }]) {
        await assertFails(areaWrite(manager, 'mountain', { ...disabled, ...patch }));
      }
      await assertSucceeds(areaWrite(manager, 'mountain', disabled));
      const reapplied = { ...disabled, disabled: false, revision: 3, updatedAt: 3000, operationId: 'area-reapply', label: '수정된 산림 범위' };
      await assertSucceeds(areaWrite(manager, 'mountain', reapplied));
      await assertFails(areaWrite(manager, 'mountain', { ...reapplied, revision: 4, updatedAt: 2000, operationId: 'area-backdated' }));
      await assertFails(setDoc(doc(manager, 'lightingAreas/mountain'), reapplied));
      assert.deepEqual((await getDoc(doc(manager, 'lightingAreaOperations/area-create'))).data().snapshot, initial);
      assert.deepEqual((await getDoc(doc(manager, 'lightingAreaOperations/area-disable'))).data().snapshot, disabled);
      assert.equal((await getDoc(doc(staff(), 'lightingAreas/mountain'))).data().disabled, false);
    });

    test('a road corridor survives a Firestore round trip and a width-only revision, with its old receipt intact', async () => {
      const core = require('../../app/lighting-area-core.js'), manager = admin(), reader = staff();
      const points = [{ lat: 35.15, lng: 126.92 }, { lat: 35.15, lng: 126.921 }, { lat: 35.1505, lng: 126.922 }];
      const area = (width, revision) => {
        const shape = core.normalize({ label: '도로 시험 구간', reason: 'non_walkway', effect: 'exclude', disabled: false,
          shape: 'polygon', radius: 0, vertices: core.lineVertices(points, width) });
        return lightingArea({ ...shape, revision, updatedAt: revision * 1000, operationId: core.LINE_OPERATION + '-test-' + revision });
      };
      const initial = area(20, 1), revised = area(12, 2);
      await assertSucceeds(areaWrite(manager, 'road', initial));
      const read = async () => (await assertSucceeds(getDoc(doc(reader, 'lightingAreas/road')))).data();
      assert.deepEqual(core.editableLine(await read()), { points, width: 20 });
      await assertFails(areaWrite(reader, 'road', { ...revised, updatedBy: 'inspector-a' }));
      await assertSucceeds(areaWrite(manager, 'road', revised));
      assert.deepEqual(core.editableLine(await read()), { points, width: 12 });
      const receipt = await assertSucceeds(getDoc(doc(reader, 'lightingAreaOperations/' + initial.operationId)));
      assert.deepEqual(receipt.data().snapshot, initial);
    });

    test('area schema checks every polygon vertex including the final allowed one and rejects invalid scopes', async () => {
      const manager = admin();
      const vertices = Array.from({ length: 32 }, (_, i) => ({ lat: 35.15 + Math.sin(i * Math.PI / 16) * .001, lng: 126.92 + Math.cos(i * Math.PI / 16) * .001 }));
      const polygon = lightingArea({ shape: 'polygon', radius: 0, vertices, operationId: 'area-polygon' });
      await assertSucceeds(areaWrite(manager, 'polygon', polygon));
      await assertSucceeds(areaWrite(manager, 'polygon', { ...polygon, disabled: true, revision: 2, updatedAt: 2000, operationId: 'area-polygon-disable' }));
      await assertSucceeds(areaWrite(manager, 'public-path', lightingArea({ effect: 'include', reason: 'public_path', radius: 5, operationId: 'area-path' })));
      const invalid = [{ label: '' }, { note: 'x'.repeat(1001) }, { lat: NaN }, { lat: 86 }, { lng: Infinity }, { lng: 181 },
        { radius: 4 }, { radius: 1001 }, { radius: NaN }, { vertices: [vertices[0]] }, { shape: 'rectangle' },
        { effect: 'hidden' }, { effect: 'include', reason: 'mountain' }, { reason: 'unknown' }, { disabled: 'yes' }, { extra: true },
        { shape: 'polygon', radius: 0, vertices: vertices.slice(0, 2) }, { shape: 'polygon', radius: 0, vertices: [...vertices, vertices[0]] },
        { shape: 'polygon', radius: 5, vertices }, { shape: 'polygon', radius: 0, vertices: [...vertices.slice(0, 31), { lat: 91, lng: 126.92 }] },
        { shape: 'polygon', radius: 0, vertices: [...vertices.slice(0, 31), { lat: NaN, lng: 126.92 }] },
        { shape: 'polygon', radius: 0, vertices: [...vertices.slice(0, 31), { lat: 35.15, lng: Infinity }] },
        { shape: 'polygon', radius: 0, vertices: [...vertices.slice(0, 31), { lat: 35.15, lng: '126.92' }] },
        { shape: 'polygon', radius: 0, vertices: [...vertices.slice(0, 31), { lat: 35.15, lng: 126.92, unexpected: true }] },
        { shape: 'polygon', radius: 0, vertices: [null, ...vertices.slice(1)] }];
      for (let i = 0; i < invalid.length; i++) await assertFails(areaWrite(manager, 'invalid-area-' + i, lightingArea({ ...invalid[i], operationId: 'area-invalid-' + i })));
    });

    test('area receipts cannot be detached, forged, reused or appended to an unchanged area', async () => {
      const manager = admin(), record = lightingArea();
      await assertFails(setDoc(doc(manager, 'lightingAreaOperations/area-create'), areaReceipt('mountain', record)));
      for (const patch of [{ recordId: 'other' }, { by: 'inspector-a' }, { at: 999 }, { revision: 2 }, { requestHash: 'bad' },
        { snapshot: { ...record, reason: 'other' } }, { extra: true }]) await assertFails(areaWrite(manager, 'mountain', record, patch));
      await assertSucceeds(areaWrite(manager, 'mountain', record));
      await assertFails(setDoc(doc(manager, 'lightingAreaOperations/append-only'), areaReceipt('mountain', { ...record, operationId: 'append-only', revision: 2 })));
      await assertFails(areaWrite(manager, 'mountain', { ...record, revision: 2, updatedAt: 2000 }));
      for (const client of [manager, staff()]) {
        await assertFails(updateDoc(doc(client, 'lightingAreaOperations/area-create'), { snapshot: { ...record, disabled: true } }));
        await assertFails(deleteDoc(doc(client, 'lightingAreaOperations/area-create')));
      }
      // Even a preexisting malformed area cannot mint a new receipt without an area revision change.
      const seeded = lightingArea({ operationId: 'unrecorded-operation' });
      await seed({ 'lightingAreas/unrecorded': seeded });
      await assertFails(setDoc(doc(manager, 'lightingAreaOperations/unrecorded-operation'), areaReceipt('unrecorded', seeded)));
    });

    test('area reads and writes remain locked during an incomplete operational restore', async () => {
      const record = lightingArea();
      await seed({ 'lightingAreas/mountain': record, 'lightingAreaOperations/area-create': areaReceipt('mountain', record),
        'meta/operationalRestore': { status: 'partial', operationId: 'bulk' } });
      for (const client of [admin(), staff()]) {
        await assertFails(getDoc(doc(client, 'lightingAreas/mountain')));
        await assertFails(getDoc(doc(client, 'lightingAreaOperations/area-create')));
      }
      await assertFails(areaWrite(admin(), 'mountain', lightingArea({ revision: 2, updatedAt: 2000, disabled: true, operationId: 'area-during-restore' })));
    });

    test('actual area transactions deduplicate concurrent saves and retries without undoing later scope decisions', async () => {
      const commands = require('../../app/lighting-area-commands.js'), client = admin();
      const adapter = { doc: key => doc(client, key), runTransaction: fn => runTransaction(client, fn) };
      const context = { db: adapter, fb: adapter, user: 'admin', admin: true }, raw = lightingArea();
      const first = { id: 'actual-area-create', recordId: 'actual-area', actor: 'admin', at: 1000, expectedRevision: 0, data: raw };
      const results = await Promise.all([commands.execute(first, context), commands.execute(first, context)]);
      assert.equal(results.filter(result => result.alreadyApplied).length, 1);
      const second = { ...first, id: 'actual-area-disable', at: 2000, expectedRevision: 1, data: { ...raw, disabled: true } };
      await commands.execute(second, context);
      assert.equal((await commands.execute(first, context)).alreadyApplied, true);
      assert.equal((await commands.execute(second, context)).alreadyApplied, true);
      const latest = (await getDoc(doc(client, 'lightingAreas/actual-area'))).data();
      assert.equal(latest.disabled, true); assert.equal(latest.revision, 2);
      await assert.rejects(commands.execute({ ...first, data: { ...raw, label: '다른 요청' } }, context), { code: 'conflict' });
      await assert.rejects(commands.execute({ ...first, id: 'stale-area-create' }, context), { code: 'conflict' });
    });

    test('users without staff roles cannot read or write staff records or self-assign a role after setup', async () => {
      const outsider = env.authenticatedContext('outsider').firestore();
      await seed({ 'lights/p1': { status: '정상', updatedAt: 1 } });
      await assertFails(getDoc(doc(outsider, 'lights/p1')));
      await assertFails(setDoc(doc(outsider, 'lights/p2'), { status: '고장', updatedAt: 1 }));
      await assertFails(setDoc(doc(outsider, 'roles/outsider'), { role: 'admin' }));
      await assertFails(setDoc(doc(staff(), 'roles/inspector-a'), { role: 'admin' }));
    });

    test('an older inspection cannot undo a newer status decision, and a fast phone clock is refused', async () => {
      await seed({ 'lights/p9': { status: '정상', statusAt: 5000, lastInspected: 1000, updatedAt: 5000, lastRepairedAt: 5000 } });
      const db = staff(), now = Date.now();
      // an inspection made before the repair sign-off may move lastInspected, but not the status
      await assertFails(updateDoc(doc(db, 'lights/p9'), { status: '고장', statusAt: 3000, lastInspected: 3000, lastResult: '고장', updatedAt: 3000 }));
      await assertSucceeds(updateDoc(doc(db, 'lights/p9'), { lastInspected: 3000, updatedAt: 5000 }));
      // an older client without statusAt: its inspection date counts
      await assertFails(updateDoc(doc(db, 'lights/p9'), { status: '고장', lastInspected: 4000, lastResult: '고장', updatedAt: 4000 }));
      await assertSucceeds(updateDoc(doc(db, 'lights/p9'), { status: '고장', lastInspected: 6000, lastResult: '고장', updatedAt: 6000 }));
      // a phone a month ahead cannot freeze the light
      await assertFails(updateDoc(doc(db, 'lights/p9'), { status: '정상', statusAt: now + 30 * 86400000, lastInspected: now + 30 * 86400000, updatedAt: now }));
      await assertSucceeds(updateDoc(doc(db, 'lights/p9'), { status: '정상', statusAt: now, lastInspected: now, updatedAt: now }));
      // administrators may still set a status directly (repair sign-off, corrections)
      await assertSucceeds(updateDoc(doc(admin(), 'lights/p9'), { status: '수리중', statusAt: now + 1, updatedAt: now + 1 }));
    });

    test('the staff roster is readable by staff only; anyone signed in reads just their own role', async () => {
      await seed({ 'roles/outsider': { role: 'resident', name: '주민' } });
      const outsider = env.authenticatedContext('outsider').firestore(), stranger = env.authenticatedContext('stranger').firestore();
      await assertFails(getDocs(collection(outsider, 'roles')));
      await assertFails(getDoc(doc(outsider, 'roles/admin')));
      await assertSucceeds(getDoc(doc(outsider, 'roles/outsider')));
      await assertSucceeds(getDoc(doc(stranger, 'roles/stranger')));
      await assertSucceeds(getDocs(collection(staff(), 'roles')));
    });

    test('inspector-made reports start as 접수 with known fields, and expiry can never be pushed out', async () => {
      const db = staff(), base = { issue: '꺼짐', location: '', dong: '', code: '산수동 1', lightId: null, desc: '', via: '전화', receipt: '', contact: '', status: '접수', createdAt: 1000, reporterId: 'inspector-a' };
      await assertSucceeds(setDoc(doc(db, 'reports/ok'), base));
      await assertFails(setDoc(doc(db, 'reports/done'), { ...base, status: '완료' }));
      await assertFails(setDoc(doc(db, 'reports/extra'), { ...base, resolvedBy: 'admin' }));
      await assertFails(setDoc(doc(db, 'reports/forever'), { ...base, privacyExpiresAt: 9e15 }));
      await assertFails(setDoc(doc(db, 'reports/other'), { ...base, reporterId: 'admin' }));
      await seed({ 'reports/kept': { ...base, privacyExpiresAt: 5000 } });
      await assertFails(updateDoc(doc(admin(), 'reports/kept'), { privacyExpiresAt: 9000 }));
      await assertFails(updateDoc(doc(admin(), 'reports/kept'), { privacyExpiresAt: deleteField() }));
      await assertSucceeds(updateDoc(doc(admin(), 'reports/kept'), { privacyExpiresAt: 4000 }));
      await assertSucceeds(updateDoc(doc(admin(), 'reports/kept'), { status: '처리중', updatedAt: 2000 }));
    });

    test('manual privacy command removes original and imported private fields through authorized transactions', async () => {
      const Privacy = require('../../app/privacy.js'), now = Date.now(), day = 86400000;
      await seed({
        'citizen_reports/expired-original': citizen({ at: now - 120 * day, privacyExpiresAt: now - day, contact: 'synthetic', photo: 'data:image/jpeg;base64,AAAA', lat: 35.14, lng: 126.92 }),
        'reports/short-retention': { issue: '꺼짐', location: '', dong: '', code: '산수동 1', lightId: null, desc: 'keep', via: '전화', receipt: '', contact: 'synthetic', status: '접수', createdAt: now - 60 * day, privacyExpiresAt: now - day, reporterId: 'inspector-a' }
      });
      const adapter = client => ({ doc: name => doc(client, name), runTransaction: fn => runTransaction(client, fn) });
      const targets = [{ collection: 'reports', id: 'short-retention' }, { collection: 'citizen_reports', id: 'expired-original' }];
      await assertFails(Privacy.execute({ actor: 'inspector-a', at: now, privacyDays: 90, targets }, { actor: 'inspector-a', admin: true, firebase: adapter(staff()) }));
      const client = admin();
      await assertSucceeds(Privacy.execute({ actor: 'admin', at: now, privacyDays: 90, targets }, { actor: 'admin', admin: true, firebase: adapter(client) }));
      for (const target of targets) {
        const row = (await getDoc(doc(client, target.collection + '/' + target.id))).data();
        assert.equal(row.contact, ''); assert.equal(row.lat, null); assert.equal(row.photo, null); assert.ok(row.privacyPurgedAt);
        assert.equal(row.privacyExpiresAt, now - day);
      }
    });

    test('server-owned restore receipts and health cannot be forged by client administrators',async()=>{
      await assertFails(setDoc(doc(admin(),'restoreOperations/forged'),{status:'applied',by:'admin'}));
      await assertFails(setDoc(doc(admin(),'systemHealth/retention'),{lastSuccessAt:Date.now()}));
      await seed({'restoreOperations/server':{status:'applied',by:'admin'},'systemHealth/retention':{lastSuccessAt:1}});
      await assertSucceeds(getDoc(doc(admin(),'restoreOperations/server')));
      await assertFails(getDoc(doc(staff(),'restoreOperations/server')));
      await assertFails(getDoc(doc(staff(),'systemHealth/retention')));
      await seed({'meta/operationalRestore':{status:'partial',operationId:'bulk'}});
      await assertFails(setDoc(doc(admin(),'inventory/during-restore'),{name:'램프',unit:'개',quantity:1,unitCost:1,revision:1,updatedAt:1,updatedBy:'admin'}));
    });
    test('imported external sources require admin and unconfirmed initial lighting conditions',async()=>{
      const source=lighting({sourceAgency:'타 기관',sourceRecordId:'lamp-1',sourceDataset:'공개 대장',sourceUpdatedAt:0,importedAt:1000,importBatchId:'import-1',status:'unknown',schedule:'unknown',nightConfirmed:false,level:'unknown',lux:null,distinct:false,linkedLightId:''});
      await assertFails(lightingWrite(staff(),'external-1',source));
      const imported={...source,createdBy:'admin',updatedBy:'admin',operationId:'import-admin'};
      await assertFails(lightingWrite(admin(),'external-lit',{...imported,status:'on',nightConfirmed:true}));
      await assertSucceeds(lightingWrite(admin(),'external-1',imported));
    });
    function workflowWrite(client,entity,id,record){const batch=writeBatch(client);batch.set(doc(client,(entity==='task'?'lightingTasks/':'lightingRuns/')+id),record);batch.set(doc(client,'lightingWorkflowOperations/'+record.operationId),{schemaVersion:1,entity,recordId:id,by:record.updatedBy,at:record.updatedAt,revision:record.revision,requestHash:'b'.repeat(64)});return batch.commit();}
    test('lighting tasks enforce assignment, bounded evidence and immutable completion receipts',async()=>{
      const now=Date.now(),task={schemaVersion:1,title:'밝기 재확인',lat:35.15,lng:126.92,radius:20,note:'',originKind:'manual',originId:'',evidenceIds:[],assignedTo:'inspector-a',dueAt:now+86400000,reviewMinute:1260,status:'open',observationId:'',completionNote:'',completedAt:0,completedBy:'',createdAt:now,createdBy:'inspector-a',updatedAt:now,updatedBy:'inspector-a',revision:1,operationId:'task-create'};
      await assertFails(workflowWrite(staff(),'task','other-task',{...task,assignedTo:'inspector-b'}));
      await assertSucceeds(workflowWrite(staff(),'task','task',task));
      const completed={...task,status:'completed',observationId:'observed',completionNote:'확인',completedAt:now+1000,completedBy:'inspector-a',updatedAt:now+1000,revision:2,operationId:'task-complete'};
      await assertFails(workflowWrite(staff(),'task','task',completed));
      await seed({'lightingContext/observed':lighting({kind:'observation',level:'dark',observedAt:now,schedule:'always',nightConfirmed:true,removed:false})});
      await assertFails(workflowWrite(otherStaff(),'task','task',{...completed,completedBy:'inspector-b',updatedBy:'inspector-b'}));
      await assertSucceeds(workflowWrite(staff(),'task','task',completed));
      await assertFails(workflowWrite(staff(),'task','task',{...task,revision:3,updatedAt:now+2000,operationId:'task-reopen'}));
      await assertSucceeds(workflowWrite(admin(),'task','task',{...task,revision:3,updatedAt:now+2000,updatedBy:'admin',operationId:'task-reopen-admin'}));
      await assertFails(deleteDoc(doc(admin(),'lightingTasks/task')));
      await assertFails(updateDoc(doc(admin(),'lightingWorkflowOperations/task-complete'),{at:123}));
    });
    test('saved lighting runs are bounded, receipt-backed and immutable',async()=>{
      const now=Date.now(),run={schemaVersion:1,modelVersion:'test-v1',reviewedAt:now,minute:1260,mode:'pairs',dong:'전체',facilityKind:'전체',registryCount:2,contextCount:0,roadCount:0,candidateCount:0,inputDigest:'a'.repeat(64),inputVersionsJson:'[]',settingsJson:'{}',candidatesJson:'[]',evaluationJson:'{}',payloadBytes:400,createdAt:now,createdBy:'inspector-a',updatedAt:now,updatedBy:'inspector-a',revision:1,operationId:'run-create'};
      await assertFails(setDoc(doc(staff(),'lightingRuns/run'),run));
      await assertSucceeds(workflowWrite(staff(),'run','run',run));
      await assertFails(updateDoc(doc(admin(),'lightingRuns/run'),{candidateCount:999}));
      await assertFails(workflowWrite(staff(),'run','large',{...run,payloadBytes:600001,operationId:'run-large'}));
    });
    test('report facility relinking preserves receipt, needs admin and writes its immutable event atomically',async()=>{
      await seed({'reports/relink':{lightId:null,code:'',dong:'',createdAt:1000,status:'접수',desc:'원문 유지',receipt:'R-original'}});
      const event={schemaVersion:1,type:'facility-linked',reportId:'relink',fromLightId:'',toLightId:'p1',reason:'표찰 확인',by:'admin',at:2000,revision:1,requestHash:'c'.repeat(64)};
      const patch={lightId:'p1',code:'산수동 1',dong:'산수동',linkRevision:1,linkEventId:'link-command',linkUpdatedBy:'admin',updatedAt:2000,workId:''};
      await assertFails(updateDoc(doc(admin(),'reports/relink'),patch));
      const manager=admin(),batch=writeBatch(manager);batch.update(doc(manager,'reports/relink'),patch);batch.set(doc(manager,'reportEvents/link-command'),event);await assertSucceeds(batch.commit());
      assert.equal((await getDoc(doc(admin(),'reports/relink'))).data().receipt,'R-original');
      await assertFails(updateDoc(doc(admin(),'reportEvents/link-command'),{reason:'변경'}));
      await assertFails(updateDoc(doc(staff(),'reports/relink'),{lightId:'p2'}));
    });

    test('patrol-only escalation preserves full inspection and reinspection and cannot clear a fault', async () => {
      const db = staff();
      await assertSucceeds(setDoc(doc(db, 'lights/patrol-first'), { status: '점검필요', statusAt: 1000, updatedAt: 1000 }));
      await seed({ 'lights/p1': { status: '정상', statusAt: 1000, updatedAt: 1000, lastInspected: 900, lastResult: '정상', redoNote: '전선 점검' } });
      await assertSucceeds(updateDoc(doc(db, 'lights/p1'), { status: '고장', statusAt: 2000, updatedAt: 2000 }));
      const saved = (await getDoc(doc(db, 'lights/p1'))).data();
      assert.equal(saved.lastInspected, 900); assert.equal(saved.redoNote, '전선 점검'); assert.equal(saved.lastResult, '정상');
      await assertFails(updateDoc(doc(db, 'lights/p1'), { status: '정상', statusAt: 3000, updatedAt: 3000 }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { status: '점검필요', statusAt: 3000, updatedAt: 3000 }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { statusAt: 1500, updatedAt: 1500 }));
      await assertFails(updateDoc(doc(db, 'lights/p1'), { statusAt: Date.now() + 600000, updatedAt: Date.now() + 600000 }));
    });

    test('metadata edits on completed work preserve its original completer and evidence', async () => {
      const C = require('../../app/operations-core'), manager = admin();
      const work = { ...C.createOrder({ title: '검수 대기', assignedTo: 'inspector-a' }, { id: 'p1', code: '산수동 1', dong: '산수동' }, 'admin', 1000), status: 'completed', revision: 3, updatedAt: 3000, updatedBy: 'inspector-a', afterPhotos: ['waiting-photo'], completedAt: 3000, completedBy: 'inspector-a', completionNote: '수리' };
      await seed({ 'workOrders/edit-waiting': work, 'photos/waiting-photo': photo({ workId: 'edit-waiting', kind: 'work' }) });
      await assertFails(updateDoc(doc(staff(), 'workOrders/edit-waiting'), { title: '임의 변경', revision: 4, updatedAt: 4000, updatedBy: 'inspector-a' }));
      await assertSucceeds(updateDoc(doc(manager, 'workOrders/edit-waiting'), { title: '검수 전 제목 정정', assignedTo: 'inspector-b', dueAt: 5000, priority: '긴급', revision: 4, updatedAt: 4000, updatedBy: 'admin' }));
      const saved = (await getDoc(doc(manager, 'workOrders/edit-waiting'))).data();
      assert.equal(saved.completedBy, 'inspector-a'); assert.equal(saved.completedAt, 3000); assert.deepEqual(saved.afterPhotos, ['waiting-photo']);
      await assertFails(updateDoc(doc(manager, 'workOrders/edit-waiting'), { completionNote: '대체', revision: 5, updatedAt: 5000 }));
    });

    test('inventory metadata edits keep a fingerprinted immutable history receipt', async () => {
      const manager = admin(), item = { name: '램프', unit: '개', quantity: 10, unitCost: 100, revision: 1, updatedAt: 1000, updatedBy: 'admin' };
      await seed({ 'inventory/item': item });
      const batch = writeBatch(manager);
      batch.update(doc(manager, 'inventory/item'), { name: 'LED 램프', unitCost: 150, revision: 2, updatedAt: 2000 });
      batch.set(doc(manager, 'inventoryMoves/item-edit'), { itemId: 'item', delta: 0, reason: '기본정보 수정', at: 2000, by: 'admin', revision: 2, requestHash: 'a'.repeat(64) });
      await assertSucceeds(batch.commit());
      await assertFails(updateDoc(doc(manager, 'inventoryMoves/item-edit'), { reason: '이력 대체' }));
      await assertFails(setDoc(doc(manager, 'inventoryMoves/bad-hash'), { itemId: 'item', delta: 0, reason: '기본정보 수정', at: 2000, by: 'admin', revision: 2, requestHash: 'invalid' }));
    });

    test('real work assignment and inventory metadata commands are atomic, idempotent authorized transactions', async () => {
      const C = require('../../app/operations-core'), W = require('../../app/work-commands'), manager = admin();
      const context = { db: manager, user: 'admin', admin: true, fb: { doc: key => doc(manager, key), runTransaction: fn => runTransaction(manager, fn) } };
      await seed({ 'workOrders/unassigned': C.createOrder({ title: '일괄 배정' }, { id: 'p1', code: '산수동 1', dong: '산수동' }, 'admin', 1000), 'inventory/item': { name: '램프', unit: '개', quantity: 10, unitCost: 100, revision: 1, updatedAt: 1000, updatedBy: 'admin' } });
      const assign = { id: 'assign-draft', kind: 'assign', workId: 'unassigned', actor: 'admin', at: 2000, input: { expectedRevision: 1, assignedTo: 'inspector-a', priority: '긴급', dueAt: 5000 } };
      await W.execute(assign, context); await W.execute(assign, context);
      const work = (await getDoc(doc(manager, 'workOrders/unassigned'))).data(); assert.equal(work.status, 'assigned'); assert.equal(work.revision, 2); assert.equal(work.priority, '긴급');
      const inventory = { id: 'stock-info-edit', kind: 'inventory-update', itemId: 'item', actor: 'admin', at: 3000, expectedRevision: 1, input: { name: 'LED 램프', unitCost: 150 }, reason: '기준 정보 정정' };
      await W.execute(inventory, context); await W.execute(inventory, context);
      const item = (await getDoc(doc(manager, 'inventory/item'))).data(); assert.equal(item.quantity, 10); assert.equal(item.revision, 2); assert.equal(item.unitCost, 150);
      const event = (await getDoc(doc(manager, 'inventoryMoves/stock-info-edit'))).data(); assert.equal(event.delta, 0); assert.match(event.requestHash, /^[a-f0-9]{64}$/);
    });

    test('v61 work creation rejects an acknowledgement author without an acknowledgement time', async () => {
      const C=require('../../app/operations-core'),manager=admin();
      const order=C.createOrder({title:'배정 확인 생성 검증',workflowVersion:2,assignedTo:'inspector-a',dueAt:5000},{id:'p1',code:'1'},'admin',1000);
      await assertSucceeds(setDoc(doc(manager,'workOrders/valid-unacknowledged'),order));
      await assertFails(setDoc(doc(manager,'workOrders/forged-unacknowledged'),{...order,acknowledgedAt:0,acknowledgedBy:'inspector-b'}));
      const saved=(await getDoc(doc(manager,'workOrders/valid-unacknowledged'))).data();
      assert.equal(saved.acknowledgedAt,0);assert.equal(saved.acknowledgedBy,'');
    });
    test('v61 work status transitions bind a changed hold author to the acting assignee', async () => {
      const C=require('../../app/operations-core'),manager=admin(),worker=staff();
      const order=C.createOrder({title:'작업 시작 보류 작성자 검증',workflowVersion:2,assignedTo:'inspector-a',dueAt:5000},{id:'p1',code:'1'},'admin',1000);
      await assertSucceeds(setDoc(doc(manager,'workOrders/start-and-hold'),order));
      const hold={reason:'material',note:'',nextAt:6000,nextAction:'자재 입고 확인',since:2000,by:'inspector-b'};
      const patch={status:'in_progress',hold,revision:2,updatedAt:2000,updatedBy:'inspector-a'};
      await assertFails(updateDoc(doc(worker,'workOrders/start-and-hold'),patch));
      const unchanged=(await getDoc(doc(worker,'workOrders/start-and-hold'))).data();
      assert.equal(unchanged.status,'assigned');assert.equal(unchanged.revision,1);assert.equal(unchanged.hold,null);
      await assertSucceeds(updateDoc(doc(worker,'workOrders/start-and-hold'),{...patch,hold:{...hold,by:'inspector-a'}}));
      const saved=(await getDoc(doc(worker,'workOrders/start-and-hold'))).data();
      assert.equal(saved.status,'in_progress');assert.equal(saved.dueAt,5000);assert.equal(saved.hold.by,'inspector-a');
    });
    test('v61 assignee can acknowledge and hold work without changing status or deadlines', async () => {
      const C=require('../../app/operations-core'),W=require('../../app/work-commands'),manager=admin(),worker=staff();
      const order=C.createOrder({title:'긴급 확인',workflowVersion:2,assignedTo:'inspector-a',priority:'긴급',dueAt:5000},{id:'p1',code:'1'},'admin',1000);
      await assertSucceeds(setDoc(doc(manager,'workOrders/process'),order));
      const context={db:worker,user:'inspector-a',admin:false,fb:{doc:key=>doc(worker,key),runTransaction:fn=>runTransaction(worker,fn)}};
      await W.execute({id:'ack-process',kind:'acknowledge',workId:'process',actor:'inspector-a',at:2000,input:{expectedRevision:1}},context);
      await W.execute({id:'hold-process',kind:'hold',workId:'process',actor:'inspector-a',at:3000,input:{expectedRevision:2,reason:'material',note:'',nextAt:6000,nextAction:'입고 확인'}},context);
      const saved=(await getDoc(doc(worker,'workOrders/process'))).data(); assert.equal(saved.status,'assigned');assert.equal(saved.dueAt,5000);assert.equal(saved.hold.reason,'material');assert.equal(saved.acknowledgedBy,'inspector-a');
      await assertFails(updateDoc(doc(otherStaff(),'workOrders/process'),{acknowledgedBy:'inspector-b',acknowledgedAt:4000,updatedBy:'inspector-b',updatedAt:4000,revision:4}));
      for(const hold of [{...saved.hold,nextAt:3000},{...saved.hold,reason:'other',note:''}])await assertFails(updateDoc(doc(worker,'workOrders/process'),{hold,revision:4,updatedAt:4000,updatedBy:'inspector-a'}));
      await assertFails(updateDoc(doc(manager,'workOrders/process'),{priority:'invalid',revision:4,updatedAt:4000,updatedBy:'admin'}));
    });
    test('v61 physical cabinet and circuit transactions require admin and immutable matching receipts', async () => {
      const A=require('../../app/asset-maintenance-commands'),manager=admin(),context={db:manager,user:'admin',admin:true,byId:id=>({id}),fb:{doc:key=>doc(manager,key),runTransaction:fn=>runTransaction(manager,fn)}};
      const cabinet={id:'new-cab',entity:'cabinet',recordId:'cab',expectedRevision:0,actor:'admin',at:1000,data:{code:'C1',label:'분전함',dong:'동명동',lat:null,lng:null,note:'',disabled:false}};
      await A.execute(cabinet,context);await A.execute(cabinet,context);
      await A.execute({id:'new-circuit',entity:'circuit',recordId:'circuit',expectedRevision:0,actor:'admin',at:2000,data:{cabinetId:'cab',code:'R1',label:'회로',note:'',disabled:false}},context);
      await A.execute({id:'new-link',entity:'link',recordId:'p1',expectedRevision:0,actor:'admin',at:3000,data:{lightId:'p1',cabinetId:'cab',circuitId:'circuit',confirmationNote:'도면 확인'}},context);
      assert.equal((await getDoc(doc(manager,'assetLinks/p1'))).data().circuitId,'circuit');
      await assertFails(updateDoc(doc(staff(),'circuits/circuit'),{label:'임의 수정',revision:2,updatedBy:'inspector-a',updatedAt:4000}));
      await assertFails(updateDoc(doc(manager,'assetOperations/new-link'),{at:999}));
      const replacement={schemaVersion:1,createdAt:4000,createdBy:'admin',updatedAt:4000,updatedBy:'admin',revision:1,operationId:'other-replacement',lightId:'p1',component:'other',replacedAt:3000,manufacturer:'',model:'',warrantyEnd:0,workId:'',note:''};
      const malformed=writeBatch(manager);malformed.set(doc(manager,'assetReplacements/other-replacement'),replacement);malformed.set(doc(manager,'assetOperations/other-replacement'),{schemaVersion:1,entity:'replacement',recordId:'other-replacement',by:'admin',at:4000,revision:1,requestHash:'a'.repeat(64),snapshot:replacement});await assertFails(malformed.commit());
    });
    test('v61 inspection evidence accepts incomplete and not-applicable responses plus typed measurements', async () => {
      const record=inspection({checks:{lamp:'uninspected',flicker:'na',fixture:'ok',pole:'ok',base:'ok',cabinet:'ok',leak:'bad',tree:'na'},result:'고장',inspectionComplete:false,checkReasons:{lamp:'주간이라 점등 미확인',flicker:'점등 미실시',tree:'해당 수목 없음'},readings:[{kind:'leakageCurrent',value:1,unit:'mA',at:1000,by:'inspector-a'}]});
      await assertSucceeds(typedInspectionWrite(staff(),'incomplete-v61',record));
      await assertFails(typedInspectionWrite(staff(),'false-complete-v61',{...record,result:'정상',inspectionComplete:true}));
      await assertFails(typedInspectionWrite(staff(),'forged-reading-v61',{...record,readings:[{kind:'leakageCurrent',value:1,unit:'MΩ',at:1000,by:'inspector-a'}]}));
    });
    for(let reasonCount=0;reasonCount<=8;reasonCount++) for(const photoCount of (reasonCount===0||reasonCount===8?[0,6]:[6])) test('v61 full inspection commits '+photoCount+' original photos and ten typed readings atomically with '+reasonCount+' separate reasons', async () => {
      const mixed=reasonCount>0;
      const db=staff(),batch=writeBatch(db),id='full-v61',thumbs=[];
      for(let i=0;i<photoCount;i++){const key='full-v61-photo-'+i;thumbs.push({id:key,label:'점검 증빙',t:'data:image/jpeg;base64,dGVzdA=='});batch.set(doc(db,'photos/'+key),photo({inspId:id}));}
      const codes=['lamp','flicker','fixture','pole','base','cabinet','leak','tree'];
      const checks=Object.fromEntries(codes.map((k,i)=>[k,i<reasonCount?(i%2?'na':'uninspected'):'ok']));
      const typed={checks,inspectionComplete:!mixed,checkReasons:Object.fromEntries(codes.slice(0,reasonCount).map(k=>[k,k+' 항목의 개별 확인 사유'])),result:mixed?'점검필요':'정상'};
      const readings=Array.from({length:10},(_,i)=>({kind:i%2?'leakageCurrent':'insulationResistance',value:i+1,unit:i%2?'mA':'MΩ',at:1000,by:'inspector-a'}));
      for(const invalid of (reasonCount===0||reasonCount===8?[{extra:true},{unit:'V'},{by:'inspector-b'},{at:301001},{value:'10'},{value:true},{value:null},{value:NaN},{kind:'unknown'}]:[])){
        const forged=readings.map(r=>({...r}));Object.assign(forged[9],invalid);
        await assertFails(typedInspectionWrite(db,'forged-v61-'+Object.keys(invalid)[0],inspection({...typed,readings:forged})));
      }
      const record=inspection({...typed,readings,thumbs,photoN:photoCount});
      batch.set(doc(db,'inspections/'+id),record);batch.set(doc(db,'inspectionDetails/'+id),inspectionDetails(id,record));batch.set(doc(db,'inspectionMeasurements/'+id),inspectionMeasurements(id,record));
      batch.set(doc(db,'lights/p1'),mixed?{status:'점검필요',statusAt:1000,updatedAt:1000}:{status:'정상',lastInspected:1000,lastResult:'정상',redoNote:null,updatedAt:1000});
      await assertSucceeds(batch.commit());
      const light=(await getDoc(doc(db,'lights/p1'))).data();assert.equal(light.lastInspected,mixed?undefined:1000);
      await assertSucceeds(updateDoc(doc(admin(),'inspections/'+id),{reviewedBy:'admin',reviewedAt:2000}));
      const retry=writeBatch(db);for(let i=0;i<photoCount;i++)retry.set(doc(db,'photos/full-v61-photo-'+i),photo({inspId:id}),{merge:true});
      retry.set(doc(db,'inspections/'+id),record,{merge:true});retry.set(doc(db,'inspectionDetails/'+id),inspectionDetails(id,record),{merge:true});retry.set(doc(db,'inspectionMeasurements/'+id),inspectionMeasurements(id,record),{merge:true});await assertSucceeds(retry.commit());
    });
    test('v61 typed inspection and immutable validation details require matching atomic writes and retain safe retries', async () => {
      const client=staff(),record=inspection({checks:Object.fromEntries(['lamp','flicker','fixture','pole','base','cabinet','leak','tree'].map(k=>[k,'ok'])),checkReasons:{},inspectionComplete:true,readings:[]});
      await assertFails(setDoc(doc(client,'inspections/no-details'),record));
      await assertFails(setDoc(doc(client,'inspectionDetails/no-main'),inspectionDetails('no-main',record)));
      for(const patch of [{extra:true},{inspectionId:'wrong'},{inspector:'inspector-b'},{lightId:'p2'},{date:2000},{result:'고장'},{checkReasons:{lamp:'forged'}}])await assertFails(typedInspectionWrite(client,'mismatch',record,patch));
      await assertFails(typedInspectionWrite(otherStaff(),'other-author',record));
      await assertSucceeds(typedInspectionWrite(client,'typed-retry',record));await assertSucceeds(typedInspectionWrite(client,'typed-retry',record));
      await assertFails(updateDoc(doc(client,'inspectionDetails/typed-retry'),{result:'고장'}));
      await assertFails(deleteDoc(doc(admin(),'inspectionDetails/typed-retry')));
      await assertSucceeds(updateDoc(doc(admin(),'inspections/typed-retry'),{reviewedBy:'admin',reviewedAt:2000}));
      await assertFails(updateDoc(doc(admin(),'inspections/typed-retry'),{checks:{...record.checks,lamp:'bad'}}));
      await assertFails(updateDoc(doc(admin(),'inspections/typed-retry'),{checkReasons:deleteField(),inspectionComplete:deleteField(),readings:deleteField()}));
      await assertFails(deleteDoc(doc(admin(),'inspections/typed-retry')));
      const measured={...record,readings:[{kind:'leakageCurrent',value:1,unit:'mA',at:1000,by:'inspector-a'}]};
      const missing=writeBatch(client);missing.set(doc(client,'inspections/missing-measurement'),measured);missing.set(doc(client,'inspectionDetails/missing-measurement'),inspectionDetails('missing-measurement',measured));await assertFails(missing.commit());
      await assertFails(setDoc(doc(client,'inspectionMeasurements/no-parent'),inspectionMeasurements('no-parent',measured)));
      await assertSucceeds(typedInspectionWrite(client,'measurement-retry',measured));await assertSucceeds(typedInspectionWrite(client,'measurement-retry',measured));
      await assertFails(updateDoc(doc(client,'inspectionMeasurements/measurement-retry'),{readings:[]}));
      await assertFails(deleteDoc(doc(admin(),'inspectionMeasurements/measurement-retry')));
      await seed({'inspections/legacy-typed-upgrade':inspection()});
      await assertFails(updateDoc(doc(admin(),'inspections/legacy-typed-upgrade'),{...record,inspectionComplete:true}));
      await seed({'inspections/server-restored-typed':record});
      await assertSucceeds(updateDoc(doc(admin(),'inspections/server-restored-typed'),{reviewedBy:'admin',reviewedAt:2000}));
      await assertFails(updateDoc(doc(admin(),'inspections/server-restored-typed'),{checks:{...record.checks,lamp:'bad'}}));
      const malformed={...record,checks:{...record.checks,lamp:'bad'}};await assertFails(typedInspectionWrite(client,'bad-as-normal',malformed));
    });
    test('v61 actual Firebase inspection command atomically stores the maximum incomplete evidence and retries after review', async () => {
      const vm=require('node:vm'),C=require('../../app/inspection-core'),client=staff(),id='actual-inspection-v61';
      const codes=['lamp','flicker','fixture','pole','base','cabinet','leak','tree'];
      const prepared=C.prepare({checks:Object.fromEntries(codes.map(k=>[k,'uninspected'])),checkReasons:Object.fromEntries(codes.map(k=>[k,k+' 개별 미실시 사유'])),result:'정상',readings:Array.from({length:10},(_,i)=>({kind:i%2?'leakageCurrent':'insulationResistance',unit:i%2?'mA':'MΩ',value:i,at:1000}))},codes,'inspector-a',1000);
      const photos=Array.from({length:6},(_,i)=>({id:id+'-p'+i,data:photo({inspId:id})}));
      const record=inspection({...prepared,thumbs:photos.map(p=>({id:p.id,label:'전경',t:p.data.data})),photoN:6});
      const context=vm.createContext({console,Date,Promise,DGInspectionCore:C,S:{me:'inspector-a'},db:client,FB:{fs:{doc:key=>doc(client,key),runTransaction:fn=>runTransaction(client,fn)}},GAL:{},repSlots:()=>({})});
      const source=fs.readFileSync(path.resolve(__dirname,'../../app/staff-app.js'),'utf8'),start=source.indexOf('async function inspectionOperations('),end=source.indexOf('/* Replaced at startup',start);
      vm.runInContext(source.slice(start,end),context);
      const job={id,rec:record,photos,fill:[],reps:{}};await assertSucceeds(context.commitInspectionJob(job));
      assert.equal((await getDoc(doc(client,'lights/p1'))).data().lastInspected,undefined);
      assert.equal((await getDoc(doc(client,'inspectionDetails/'+id))).data().inspectionComplete,false);
      assert.equal((await getDoc(doc(client,'inspectionMeasurements/'+id))).data().readings.length,10);
      await assertSucceeds(updateDoc(doc(admin(),'inspections/'+id),{reviewedBy:'admin',reviewedAt:2000}));
      await assertSucceeds(context.commitInspectionJob(job));
      assert.equal((await getDoc(doc(client,'inspections/'+id))).data().reviewedBy,'admin');
    });

    test('v61 preventive plans generate a four-facility cycle atomically and retry without duplicate work', async () => {
      const P=require('../../app/preventive-commands'),manager=admin(),context={db:manager,user:'admin',admin:true,fb:{doc:key=>doc(manager,key),runTransaction:fn=>runTransaction(manager,fn)}};
      const lightIds=['p1','p2','p3','p4'];
      await P.execute({id:'plan-save',kind:'save',planId:'monthly',expectedRevision:0,actor:'admin',at:1000,data:{title:'정기 확인',description:'',type:'재점검',priority:'보통',assignedTo:'inspector-a',intervalDays:30,completionDays:2,startAt:1000,lightIds,enabled:true}},context);
      const generate={id:'cycle-generate',kind:'generate',planId:'monthly',expectedRevision:1,scheduledAt:1000,actor:'admin',at:2000,targets:lightIds.map(id=>({light:{id,code:id,dong:'동명동'}}))};
      await P.execute(generate,context);await P.execute(generate,context);
      assert.equal((await getDocs(collection(manager,'workOrders'))).size,4);assert.equal((await getDocs(collection(manager,'preventiveRuns'))).size,4);
      await P.execute({id:'cycle-advance',kind:'advance',planId:'monthly',expectedRevision:1,scheduledAt:1000,actor:'admin',at:3000},context);
      assert.equal((await getDoc(doc(manager,'preventivePlans/monthly'))).data().nextAt,1000+30*86400000);
      const works=(await getDocs(collection(manager,'workOrders'))).docs.map(d=>({id:d.id,...d.data()})),scheduledAt=1000+30*86400000;
      const carry={id:'cycle-carry',kind:'generate',planId:'monthly',expectedRevision:2,scheduledAt,actor:'admin',at:scheduledAt+1000,targets:lightIds.map(id=>({light:{id,code:id,dong:'동명동'},candidateWorkId:works.find(w=>w.lightId===id).id}))};
      await P.execute(carry,context);await P.execute(carry,context);
      assert.equal((await getDocs(collection(manager,'workOrders'))).size,4);
      const runs=(await getDocs(collection(manager,'preventiveRuns'))).docs.map(d=>d.data());assert.equal(runs.length,8);assert.equal(runs.filter(r=>r.carried).length,4);
      await P.execute({id:'carry-advance',kind:'advance',planId:'monthly',expectedRevision:2,scheduledAt,actor:'admin',at:scheduledAt+2000},context);
      for(const [action,recordIds] of [['save',[]],['generate',[]],['advance',['unexpected']]])await assertFails(setDoc(doc(manager,'preventiveOperations/malformed-'+action),{schemaVersion:1,planId:'monthly',by:'admin',at:scheduledAt+3000,action,recordIds,revision:3,requestHash:'a'.repeat(64)}));
    });

    test('admin can attach a report to a completed work without replacing its original completer',async()=>{
      const C=require('../../app/operations-core'),manager=admin(),work={...C.createOrder({title:'검수 대기',assignedTo:'inspector-a'}, {id:'p1',code:'산수동 1',dong:'산수동'},'admin',1000),status:'completed',revision:3,updatedAt:3000,updatedBy:'inspector-a',afterPhotos:['waiting-photo'],completedAt:3000,completedBy:'inspector-a',completionNote:'수리'};
      await seed({'workOrders/waiting':work,'photos/waiting-photo':photo({workId:'waiting',kind:'work'}),'reports/waiting-report':{createdAt:1000,status:'접수',lightId:'p1'}});
      const batch=writeBatch(manager);batch.update(doc(manager,'workOrders/waiting'),{reportIds:['waiting-report'],revision:4,updatedAt:4000,updatedBy:'admin'});batch.update(doc(manager,'reports/waiting-report'),{workId:'waiting',updatedAt:4000});batch.set(doc(manager,'workEvents/link-waiting'),{workId:'waiting',lightId:'p1',fromStatus:'completed',toStatus:'completed',type:'reports-linked',note:'',at:4000,by:'admin',revision:4,createdAt:1000,costTotal:0,costDelta:0,requestHash:'d'.repeat(64)});await assertSucceeds(batch.commit());
      assert.equal((await getDoc(doc(manager,'workOrders/waiting'))).data().completedBy,'inspector-a');
      await seed({'workOrders/other-work':{...work,status:'assigned',revision:1,reportIds:['waiting-report']}});
      await assertFails(updateDoc(doc(manager,'reports/waiting-report'),{workId:'other-work',updatedAt:5000}));
    });
  });
}
