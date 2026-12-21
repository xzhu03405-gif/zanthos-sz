// Navigation lives in the shared Settings page. Native back is handled by the
// page history so the Android shell does not add a second Home/Exit toolbar.
export const isAndroidShell=/\bZhishenAndroid\/2\./.test(navigator.userAgent);
export function mountAndroidActions(container){
 if(isAndroidShell)document.documentElement.classList.add('android-app');
}
