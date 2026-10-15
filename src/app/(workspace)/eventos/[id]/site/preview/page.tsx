import {SitePreview} from '@/components/event-sites/preview';export const metadata={robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{id:string}>}){return <SitePreview event={(await params).id}/>;}
