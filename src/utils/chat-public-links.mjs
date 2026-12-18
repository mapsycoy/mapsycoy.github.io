// Public visitor destinations only. Keep this browser contract testable against
// the server transport so adding a navigation link cannot discard its answer.
const site=/^https:\/\/(?:mapsycoy\.github\.io|mapsycoy\.com)\/(?:ko\/)?(?:|cv\/|works\/|works\/[a-z0-9-]+\/|blog\/(?:[0-9]+\/|notes\/[a-z0-9-]+\/)?)$/;
const tistory=/^https:\/\/mapsycoy\.tistory\.com\/(?:[0-9]+|notice\/[0-9]+)$/;
// The Worker also verifies that the cited page directly relates to the portfolio.
const sourceDomains=['yonsei.ac.kr','kookmin.ac.kr','nexon.com','enuma.com','polidesign.net','direpx.com','apps.apple.com','play.google.com'];
function isSearchSource(value){
  if(value.length>420||/[\u0000-\u0020\\]/u.test(value))return false;
  try {
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port
      &&(url.hostname==='www.mapsycoy.com'||sourceDomains.some(d=>url.hostname===d||url.hostname.endsWith('.'+d)));
  }catch{return false;}
}
export const isPublicChatLink=value=>typeof value==='string'&&(site.test(value)||tistory.test(value)||value==='https://www.instagram.com/mapsycoy/'||isSearchSource(value));
