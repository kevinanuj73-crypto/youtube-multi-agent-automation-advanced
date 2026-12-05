import { Router } from 'express';
import { oauthClient, saveOAuthTokens } from '../integrations/youtube.js';
import { audit } from '../core/audit.js';

const router=Router();
router.get('/google/start',(req,res)=>{
  const oauth=oauthClient();
  const url=oauth.generateAuthUrl({access_type:'offline',prompt:'consent',scope:[
    'https://www.googleapis.com/auth/youtube.readonly',
    'https://www.googleapis.com/auth/youtube.force-ssl',
    'https://www.googleapis.com/auth/youtube.upload',
    'https://www.googleapis.com/auth/yt-analytics.readonly'
  ]});
  res.redirect(url);
});
router.get('/google/callback',async(req,res)=>{
  try{
    if(!req.query.code) return res.status(400).send('Missing OAuth code');
    const oauth=oauthClient(); const {tokens}=await oauth.getToken(String(req.query.code));
    await saveOAuthTokens(tokens); await audit('google.oauth.connected',{});
    res.send('Google/YouTube connected. You can close this page and return to your app.');
  }catch(e){res.status(500).send(`OAuth failed: ${e.message}`);}
});
export default router;
