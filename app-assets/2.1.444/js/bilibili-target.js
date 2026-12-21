export function bilibiliUidInput(value) {
  const uid=String(value??'').trim();
  if(!/^[1-9]\d*$/.test(uid))throw Error('B站需填写数字 UID，请核对平台选择');
  return uid;
}
