const test=require('node:test'),assert=require('node:assert/strict')
const {policy}=require('../scripts/signing.cjs')
test('Windows signing must use an explicitly selected certificate',()=>{
 assert.equal(policy({}),'')
 assert.equal(policy({PULSELAB_SIGN_THUMBPRINT:'a'.repeat(40)}),'A'.repeat(40))
 assert.throws(()=>policy({PULSELAB_SIGN_THUMBPRINT:'test-only'}),/Invalid/)
 assert.throws(()=>policy({PULSELAB_REQUIRE_SIGNATURE:'1'}),/required/)
 assert.throws(()=>policy({PULSELAB_REQUIRE_SIGNATURE:'true'}),/must/)
})
