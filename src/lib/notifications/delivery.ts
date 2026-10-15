import 'server-only';
export type DeliveryState='unconfigured'|'inactive'|'active';
export type NotificationEnvelope={recipientId:string;category:string;notificationId:string};
export interface NotificationAdapter{state:DeliveryState;send(envelope:NotificationEnvelope):Promise<{sent:boolean;state:DeliveryState}>;}
// No credential, phone number or sensitive content is exported to the browser.
// A future transport must resolve opt-in and authorized contact server-side.
export function whatsappAdapter():NotificationAdapter{return{state:process.env.WHATSAPP_PROVIDER?'inactive':'unconfigured',async send(){return{sent:false,state:this.state};}};}
export function pushAdapter():NotificationAdapter{return{state:process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY?'inactive':'unconfigured',async send(){return{sent:false,state:this.state};}};}
