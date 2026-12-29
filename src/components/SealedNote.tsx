/** What happens next, including the honest version when the confirmation email didn't go out. */
export function SealedNote({ emailSent }: { emailSent: boolean }) {
  return (
    <p className="mt-3 max-w-md text-lg leading-relaxed">
      {emailSent
        ? 'A calendar invite is on its way to your inbox.'
        : "Your envelope is safe, but the confirmation email didn't send. You can still open it from My Vaults."}
    </p>
  )
}
