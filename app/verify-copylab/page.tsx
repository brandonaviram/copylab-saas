import { notFound } from 'next/navigation'
import Fixture from './fixture'
export default function Page({searchParams}: {searchParams: {phone?: string}}) {
 if (process.env.NODE_ENV !== 'development') notFound()
 if (searchParams.phone) return <main><p>390px embedded viewport (not a physical device)</p><iframe title="Phone viewport" src="/verify-copylab" style={{width:390,height:844,border:'1px solid #555'}} /></main>
 return <Fixture />
}
