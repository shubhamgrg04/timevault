import { Seal } from '../components/Seal'
import { ButtonLink, Page } from '../components/ui'

export function NotFoundPage({ message = 'Nothing lives at this address.' }: { message?: string }) {
  return (
    <Page tone="blue">
      <title>Not found · Timevault</title>
      <div className="m-auto flex max-w-2xl flex-col items-center text-center">
        <Seal shape="pebble" color="pink" mood="oops" className="w-40 -rotate-6" />
        <h1 className="mt-10 font-display text-6xl leading-[0.92] sm:text-7xl">{message}</h1>
        <p className="mt-5 text-lg">Check the link for typos, or start a new vault.</p>
        <ButtonLink to="/" className="mt-8">
          Go to the start
        </ButtonLink>
      </div>
    </Page>
  )
}
