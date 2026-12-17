'use client'

export function ConfirmSubmit({
  message,
  children,
  ...props
}: { message: string } & React.ComponentProps<'button'>) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault()
      }}
      {...props}
    >
      {children}
    </button>
  )
}
