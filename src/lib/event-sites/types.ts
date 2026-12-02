export type SiteDTO={slug:string;title:string;subtitle?:string;description?:string;story?:string;dress_code?:string;faq:{question:string;answer:string}[];template:'classic'|'minimal'|'romantic'|'modern';accent:string;background:string;sections:string[];privacy:string;indexable:boolean;cover?:string;gallery:string[];today?:string;date:string;time?:string;venue?:string;address?:string;city?:string;state?:string;schedule:{activity:string;time:string;day_offset:number;venue?:string}[]};
export type ManagedSite=SiteDTO&{id:string;organization_id:string;event_id:string;cover_path?:string;gallery_paths?:string[];status:string;allow_index:boolean};
export type InvitationDTO={name:string;rsvp:string;companions:number;max_companions:number;dietary_editable:boolean;dietary?:string;message?:string|null};
export type GiftDTO={id:string;title:string;description?:string|null;store_url?:string|null;image?:string|null;price?:number|null;quantity:number;available:number;mine:boolean};
export type PublicGifts={invited:boolean;items:GiftDTO[]};
export type ManagedGift={id:string;title:string;description?:string|null;store_url?:string|null;image?:string|null;image_path?:string|null;price?:number|null;quantity:number;position:number;reserved:number};
export type FamilyInvite={group:string|null;members:{id:string;name:string;rsvp:string;self:boolean}[]};
