import { usePrePost, BigEndian, Endian, EnsureSize, LittleEndian, Offset, Peek, Post, Pre, SharePropertiesWithRelation, ValueSet } from '../prepost.ts'
import Meta from '../../metadatas.ts'
import { binread, binwrite, BinaryCursorEndianness, BinaryReader, Count, ExecutionScope, Relation, Uint16, Uint8 } from '../../index.ts'
import { EOFError } from '../../error.ts'
import type { BinaryCursor } from '../../index.ts'
import type { InstantiableObject } from '../../types.ts'

type Step<T> = (instance: T, cursor: BinaryCursor) => void

interface Steps<T> {
  before?: Step<T> // set up the instance and cursor
  during?: Step<T> // after `pre`: check its effect, simulate the read
  after?: Step<T> // after `post`: check the final state
}

function testPrePost<T extends object> (
  TargetClass: InstantiableObject<T>,
  field: keyof T | undefined, // undefined for class decorators
  { before, during, after }: Steps<T>,
  args: any[] = [],
  scope = ExecutionScope.OnBoth,
): void {
  const metadata = TargetClass[Symbol.metadata] as NonNullable<DecoratorMetadataObject>
  const instance = new TargetClass(...args)
  const cursor = new BinaryReader(new Uint8Array(32))

  before?.(instance, cursor)
  usePrePost(field ? Meta.getPre<T>(metadata, field) : Meta.getClassPre<T>(metadata), instance, cursor, scope)
  during?.(instance, cursor)
  usePrePost(field ? Meta.getPost<T>(metadata, field) : Meta.getClassPost<T>(metadata), instance, cursor, scope)
  after?.(instance, cursor)
}

describe('@Offset', () => {
  describe('with static value', () => {
    class Protocol {
      @Offset(2)
      @Uint8
      value: number
    }

    it('should move the cursor to the documented offset', () => {
      testPrePost(Protocol, 'value', {
        before: (_, cursor) => {
          expect(cursor.offset()).toBe(0)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04]).toBinReadAs(Protocol, {
        value: 0x03,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x00, 0x00, 0x03]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with value from other field', () => {
    class Protocol {
      @Uint8
      address: number

      @Offset('address')
      @Uint8
      value: number
    }

    it('should offset the protocol based on a value referenced', () => {
      testPrePost(Protocol, 'value', {
        before: (instance, cursor) => {
          instance.address = 2
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x02, 0x00, 0x01]).toBinReadAs(Protocol, {
        address: 0x02,
        value: 0x01,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x02, 0x00, 0x01]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with arithmetic', () => {
    class Protocol {
      @Uint8
      address: number

      @Offset('address + 2')
      @Uint8
      value: number
    }

    it('should offset with arithmetic operation', () => {
      testPrePost(Protocol, 'value', {
        before: (instance, cursor) => {
          instance.address = 1
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(3)
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(3)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x00, 0x00, 0x02]).toBinReadAs(Protocol, {
        address: 0x01,
        value: 0x02,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x00, 0x00, 0x02]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with a function', () => {
    class Protocol {
      @Uint8
      address: number

      @Offset((instance, cursor) => cursor.offset() + instance.address)
      @Uint8
      value: number
    }

    it('should compute the offset from the instance and the cursor', () => {
      testPrePost(Protocol, 'value', {
        before: (instance, cursor) => {
          instance.address = 2
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(3)
        },
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x00, 0x07]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with an offset past the end of the file', () => {
    class Protocol {
      @Offset(4)
      @Uint8
      value: number
    }

    it('should throw an EOFError', () => {
      expect(() => {
        binread(new BinaryReader(new Uint8Array([0x01, 0x02, 0x03, 0x04])), Protocol)
      }).toThrow(EOFError)
    })
    it('should read the last byte of the file', () => {
      expect([0x01, 0x02, 0x03, 0x04, 0x05]).toBinReadAs(Protocol, {
        value: 0x05,
      })
    })
  })
})

describe('@Offset (class)', () => {
  describe('with value from constructor', () => {
    @Offset('_offset')
    class Protocol {
      _offset: number

      @Uint8
      value: number

      constructor (offset: number) {
        this._offset = offset
      }
    }

    it('should offset the protocol based on a value passed as a parameter', () => {
      testPrePost(Protocol, undefined, {
        before: (_, cursor) => {
          expect(cursor.offset()).toBe(0)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
        },
      }, [2])
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04]).toBinReadAs(Protocol, {
        value: 0x03,
      }, { args: [2] })
    })
    it('should work w/ E2E', () => {
      expect([0x00, 0x00, 0x03]).toBinReadWriteAs(Protocol, { args: [2] })
    })
  })
})

describe('@Peek', () => {
  describe('with static value', () => {
    class Protocol {
      @Peek(2)
      @Uint8
      value: number

      @Uint8
      next: number
    }

    it('should peek the cursor to the mentionned address', () => {
      testPrePost(Protocol, 'value', {
        before: (_, cursor) => {
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
          cursor.forward(1) // simulate reading a u8
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(1)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04]).toBinReadAs(Protocol, {
        value: 0x03,
        next: 0x01,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x00, 0x03]).toBinReadWriteAs(Protocol)
    })
  })

  describe('without argument', () => {
    class Protocol {
      @Uint8
      previous: number

      @Peek()
      @Uint8
      value: number

      @Uint8
      next: number
    }

    it('should peek the cursor to the next address', () => {
      testPrePost(Protocol, 'value', {
        before: (_, cursor) => {
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(1)
          cursor.forward(1) // simulate reading a u8
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(1)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04]).toBinReadAs(Protocol, {
        value: 0x02,
        next: 0x02,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x02]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with value from other field', () => {
    class Protocol {
      @Uint8
      address: number

      @Peek('address')
      @Uint8
      value: number

      @Uint8
      next: number
    }

    it('should peek the cursor to the address referenced', () => {
      testPrePost(Protocol, 'value', {
        before: (instance, cursor) => {
          instance.address = 8
          cursor.move(2)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(8)
          cursor.forward(1) // simulate reading a u8
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(2)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x02, 0x03, 0x04]).toBinReadAs(Protocol, {
        address: 0x02,
        value: 0x04,
        next: 0x03,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x02, 0x03, 0x04]).toBinReadWriteAs(Protocol)
    })
  })
})

describe('@Endian', () => {
  describe('with static value', () => {
    class Protocol {
      @Uint16
      value_1: number

      @Endian(BinaryCursorEndianness.LittleEndian)
      @Uint16
      value_2: number

      @Uint16
      value_3: number
    }

    it('should change the endianness and then set it back', () => {
      testPrePost(Protocol, 'value_2', {
        before: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
        during: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.LittleEndian)
        },
        after: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]).toBinReadAs(Protocol, {
        value_1: 0x0102,
        value_2: 0x0403,
        value_3: 0x0506,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with a function', () => {
    class Protocol {
      @Uint8
      endian: number

      @Endian(_ => _.endian > 0 ? BinaryCursorEndianness.BigEndian : BinaryCursorEndianness.LittleEndian)
      @Uint16
      value: number
    }

    it('should change the endianness based on a value known at runtime', () => {
      testPrePost(Protocol, 'value', {
        before: (instance, cursor) => {
          instance.endian = 0
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
        during: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.LittleEndian)
        },
        after: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x00, 0x01, 0x02]).toBinReadAs(Protocol, {
        endian: 0x00,
        value: 0x0201,
      })
      expect([0x01, 0x01, 0x02]).toBinReadAs(Protocol, {
        endian: 0x01,
        value: 0x0102,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x00, 0x01, 0x02]).toBinReadWriteAs(Protocol)
      expect([0x01, 0x01, 0x02]).toBinReadWriteAs(Protocol)
    })
  })
})

describe('@Endian (class)', () => {
  describe('with static value', () => {
    @Endian(BinaryCursorEndianness.LittleEndian)
    class Protocol {
      @Uint16
      value_1: number

      @Uint16
      value_2: number

      @Uint16
      value_3: number
    }

    it('should change the endianness and then set it back', () => {
      testPrePost(Protocol, undefined, {
        before: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
        during: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.LittleEndian)
        },
        after: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]).toBinReadAs(Protocol, {
        value_1: 0x0201,
        value_2: 0x0403,
        value_3: 0x0605,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with value from constructor', () => {
    @Endian(_ => _._endian > 0 ? BinaryCursorEndianness.BigEndian : BinaryCursorEndianness.LittleEndian)
    class Protocol {
      _endian: number

      @Uint16
      value: number

      constructor (endian: number) {
        this._endian = endian
      }
    }

    it('should change the endianness based on a value passed as a parameter', () => {
      testPrePost(Protocol, undefined, {
        before: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
        during: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.LittleEndian)
        },
        after: (_, cursor) => {
          expect(cursor.getEndian()).toBe(BinaryCursorEndianness.BigEndian)
        },
      }, [0])
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02]).toBinReadAs(Protocol, {
        value: 0x0201,
      }, { args: [0] })
      expect([0x01, 0x02]).toBinReadAs(Protocol, {
        value: 0x0102,
      }, { args: [1] })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x02]).toBinReadWriteAs(Protocol, { args: [0] })
      expect([0x01, 0x02]).toBinReadWriteAs(Protocol, { args: [1] })
    })
  })
})

describe('@EnsureSize', () => {
  describe('with value from constructor', () => {
    class Protocol {
      _size: number

      @EnsureSize('_size')
      @Uint8
      value: number

      @Uint8
      next: number

      constructor (size: number) {
        this._size = size
      }
    }

    it('should move the cursor forward if the size is not met', () => {
      testPrePost(Protocol, 'value', {
        before: (_, cursor) => {
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(1)
          cursor.forward(1) // simulate reading a u8
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(3)
        },
      }, [2])
    })
    it('should move the cursor back if the size is exceeded', () => {
      testPrePost(Protocol, 'value', {
        before: (_, cursor) => {
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(1)
          cursor.forward(4) // simulate reading more than the size
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(3)
        },
      }, [2])
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04]).toBinReadAs(Protocol, {
        value: 0x01,
        next: 0x03,
      }, { args: [2] })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x00, 0x03]).toBinReadWriteAs(Protocol, { args: [2] })
    })
  })
})

describe('@EnsureSize (class)', () => {
  describe('with value from constructor', () => {
    @EnsureSize('_size')
    class Block {
      @Count(3)
      @Uint8
      content: number[]

      constructor (public _size: number) {}
    }

    class Protocol {
      block_size = 4

      @Count(2)
      @Relation(Block, 'block_size')
      blocks: Block[]
    }

    it('should move the cursor if the size is not met', () => {
      testPrePost(Block, undefined, {
        before: (_, cursor) => {
          cursor.move(1)
        },
        during: (_, cursor) => {
          expect(cursor.offset()).toBe(1)
          cursor.forward(3) // simulate reading the content
        },
        after: (_, cursor) => {
          expect(cursor.offset()).toBe(5)
        },
      }, [4])
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x00, 0x04, 0x05, 0x06, 0x00]).toBinReadAs(Protocol, {
        block_size: 4,
        blocks: [{ content: [0x01, 0x02, 0x03] }, { content: [0x04, 0x05, 0x06] }],
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01, 0x02, 0x03, 0x00, 0x04, 0x05, 0x06, 0x00]).toBinReadWriteAs(Protocol)
    })
  })
})

describe('@ValueSet', () => {
  describe('with static value', () => {
    class Protocol {
      @ValueSet(_ => 0xFF)
      value: number

      @Uint8
      next: number
    }

    it('should set a value into the decorated property without moving the cursor', () => {
      testPrePost(Protocol, 'value', {
        before: (_, cursor) => {
          cursor.move(1)
        },
        during: (instance, cursor) => {
          expect(instance.value).toBeUndefined()
          expect(cursor.offset()).toBe(1)
        },
        after: (instance, cursor) => {
          expect(instance.value).toBe(0xFF)
          expect(cursor.offset()).toBe(1)
        },
      })
    })
    it('should not set the value when writing', () => {
      testPrePost(Protocol, 'value', {
        before: (instance) => {
          instance.value = 0x01
        },
        after: (instance) => {
          expect(instance.value).toBe(0x01)
        },
      }, [], ExecutionScope.OnWrite)
    })
    it('should work w/ binread', () => {
      expect([0x01, 0x02, 0x03, 0x04]).toBinReadAs(Protocol, {
        value: 0xFF,
        next: 0x01,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01]).toBinReadWriteAs(Protocol)
    })
  })
})

describe('@Pre', () => {
  describe('with a function', () => {
    class Protocol {
      offset: number

      @Pre((instance, cursor) => { instance.offset = cursor.offset() })
      @Uint8
      value: number
    }

    it('should execute the function before the property is processed', () => {
      testPrePost(Protocol, 'value', {
        before: (instance, cursor) => {
          cursor.move(1)
          expect(instance.offset).toBeUndefined()
        },
        during: (instance, cursor) => {
          expect(instance.offset).toBe(1)
          cursor.forward(1) // simulate reading a u8
        },
        after: (instance) => {
          expect(instance.offset).toBe(1)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        offset: 0,
        value: 0x01,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with "once" option', () => {
    class Protocol {
      count = 0

      @Pre((instance) => { instance.count += 1 }, { once: true })
      @Uint8
      value: number
    }

    it('should only execute the function the first time', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      })
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      })
    })
  })

  describe('with "OnRead" scope', () => {
    class Protocol {
      count = 0

      @Pre((instance) => { instance.count += 1 }, { scope: ExecutionScope.OnRead })
      @Uint8
      value: number
    }

    it('should execute the function when reading', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      }, [], ExecutionScope.OnRead)
    })
    it('should not execute the function when writing', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      }, [], ExecutionScope.OnWrite)
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        count: 1,
        value: 0x01,
      })
    })
    it('should work w/ binwrite', () => {
      const instance = new Protocol()
      instance.value = 0x01

      binwrite(instance)
      expect(instance.count).toBe(0)
    })
  })

  describe('with "OnWrite" scope', () => {
    class Protocol {
      count = 0

      @Pre((instance) => { instance.count += 1 }, { scope: ExecutionScope.OnWrite })
      @Uint8
      value: number
    }

    it('should execute the function when writing', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      }, [], ExecutionScope.OnWrite)
    })
    it('should not execute the function when reading', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      }, [], ExecutionScope.OnRead)
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        count: 0,
        value: 0x01,
      })
    })
    it('should work w/ binwrite', () => {
      const instance = new Protocol()
      instance.value = 0x01

      binwrite(instance)
      expect(instance.count).toBe(1)
    })
  })
})

describe('@Pre (class)', () => {
  describe('with a function', () => {
    @Pre((instance, cursor) => {
      instance.offset = cursor.offset()
    })
    class Protocol {
      offset: number

      @Uint8
      value: number
    }

    it('should execute the function before the class is processed', () => {
      testPrePost(Protocol, undefined, {
        before: (instance, cursor) => {
          cursor.move(1)
          expect(instance.offset).toBeUndefined()
        },
        during: (instance, cursor) => {
          expect(instance.offset).toBe(1)
          cursor.forward(1) // simulate reading a u8
        },
        after: (instance) => {
          expect(instance.offset).toBe(1)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        offset: 0,
        value: 0x01,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with "once" option', () => {
    @Pre((instance) => {
      instance.count += 1
    }, { once: true })
    class Protocol {
      count = 0

      @Uint8
      value: number
    }

    it('should only execute the function the first time', () => {
      testPrePost(Protocol, undefined, {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      })
      testPrePost(Protocol, undefined, {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      })
    })
  })
})

describe('@Post', () => {
  describe('with a function', () => {
    class Protocol {
      offset: number

      @Post((instance, cursor) => { instance.offset = cursor.offset() })
      @Uint8
      value: number
    }

    it('should execute the function after the property is processed', () => {
      testPrePost(Protocol, 'value', {
        before: (instance, cursor) => {
          cursor.move(1)
          expect(instance.offset).toBeUndefined()
        },
        during: (instance, cursor) => {
          expect(instance.offset).toBeUndefined()
          cursor.forward(1) // simulate reading a u8
        },
        after: (instance) => {
          expect(instance.offset).toBe(2)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        offset: 1,
        value: 0x01,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with "once" option', () => {
    class Protocol {
      count = 0

      @Post((instance) => { instance.count += 1 }, { once: true })
      @Uint8
      value: number
    }

    it('should only execute the function the first time', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      })
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      })
    })
  })

  describe('with "OnRead" scope', () => {
    class Protocol {
      count = 0

      @Post((instance) => { instance.count += 1 }, { scope: ExecutionScope.OnRead })
      @Uint8
      value: number
    }

    it('should execute the function when reading', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      }, [], ExecutionScope.OnRead)
    })
    it('should not execute the function when writing', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      }, [], ExecutionScope.OnWrite)
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        count: 1,
        value: 0x01,
      })
    })
    it('should work w/ binwrite', () => {
      const instance = new Protocol()
      instance.value = 0x01

      binwrite(instance)
      expect(instance.count).toBe(0)
    })
  })

  describe('with "OnWrite" scope', () => {
    class Protocol {
      count = 0

      @Post((instance) => { instance.count += 1 }, { scope: ExecutionScope.OnWrite })
      @Uint8
      value: number
    }

    it('should execute the function when writing', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      }, [], ExecutionScope.OnWrite)
    })
    it('should not execute the function when reading', () => {
      testPrePost(Protocol, 'value', {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      }, [], ExecutionScope.OnRead)
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        count: 0,
        value: 0x01,
      })
    })
    it('should work w/ binwrite', () => {
      const instance = new Protocol()
      instance.value = 0x01

      binwrite(instance)
      expect(instance.count).toBe(1)
    })
  })
})

describe('@Post (class)', () => {
  describe('with a function', () => {
    @Post((instance, cursor) => {
      instance.offset = cursor.offset()
    })
    class Protocol {
      offset: number

      @Uint8
      value: number
    }

    it('should execute the function after the class is processed', () => {
      testPrePost(Protocol, undefined, {
        before: (instance, cursor) => {
          cursor.move(1)
          expect(instance.offset).toBeUndefined()
        },
        during: (instance, cursor) => {
          expect(instance.offset).toBeUndefined()
          cursor.forward(1) // simulate reading a u8
        },
        after: (instance) => {
          expect(instance.offset).toBe(2)
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x01]).toBinReadAs(Protocol, {
        offset: 1,
        value: 0x01,
      })
    })
    it('should work w/ E2E', () => {
      expect([0x01]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with "once" option', () => {
    @Post((instance) => {
      instance.count += 1
    }, { once: true })
    class Protocol {
      count = 0

      @Uint8
      value: number
    }

    it('should only execute the function the first time', () => {
      testPrePost(Protocol, undefined, {
        after: (instance) => {
          expect(instance.count).toBe(1)
        },
      })
      testPrePost(Protocol, undefined, {
        after: (instance) => {
          expect(instance.count).toBe(0)
        },
      })
    })
  })
})

describe('@SharePropertiesWithRelation', () => {
  describe('with a relation', () => {
    class SubProtocol {
      // Without `declare` the property is initialized to `undefined`, which
      // takes precedence over the shared value.
      declare size: number

      @Count('size')
      @Uint8
      data: number[]
    }

    class Protocol {
      @Uint8
      size: number

      @SharePropertiesWithRelation()
      @Relation(SubProtocol)
      sub: SubProtocol
    }

    it('should only share the properties while the relation is processed', () => {
      testPrePost(Protocol, 'sub', {
        before: (instance) => {
          instance.size = 2
        },
        during: () => {
          testPrePost(SubProtocol, undefined, {
            before: (sub) => {
              expect(sub.size).toBeUndefined()
            },
            during: (sub) => {
              expect(sub.size).toBe(2)
            },
          })
        },
        after: () => {
          testPrePost(SubProtocol, undefined, {
            during: (sub) => {
              expect(sub.size).toBeUndefined()
            },
          })
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x02, 0x01, 0x02]).toBinReadAs(Protocol, {
        size: 0x02,
        sub: { size: 0x02, data: [0x01, 0x02] },
      })
      expect([0x03, 0x01, 0x02, 0x03]).toBinReadAs(Protocol, {
        size: 0x03,
        sub: { size: 0x03, data: [0x01, 0x02, 0x03] },
      })
    })
    it('should work w/ E2E', () => {
      expect([0x02, 0x01, 0x02]).toBinReadWriteAs(Protocol)
    })
  })

  describe('with a property already defined in the relation', () => {
    class SubProtocol {
      shared = 1

      @Uint8
      value: number
    }

    class Protocol {
      shared = 2

      @SharePropertiesWithRelation()
      @Relation(SubProtocol)
      sub: SubProtocol
    }

    it('should not replace the value of the relation', () => {
      testPrePost(Protocol, 'sub', {
        during: () => {
          testPrePost(SubProtocol, undefined, {
            during: (sub) => {
              expect(sub.shared).toBe(1)
            },
          })
        },
      })
    })
    it('should work w/ binread', () => {
      expect([0x03]).toBinReadAs(Protocol, {
        shared: 2,
        sub: { shared: 1, value: 0x03 },
      })
    })
  })

  describe('without a relation', () => {
    it('should throw if no relation is defined', () => {
      expect(() => {
        class Protocol {
          @SharePropertiesWithRelation()
          sub: object
        }

        return Protocol
      }).toThrow('No relation defined')
    })
    it('should throw if the property is a primitive', () => {
      expect(() => {
        class Protocol {
          @SharePropertiesWithRelation()
          @Uint8
          value: number
        }

        return Protocol
      }).toThrow('No relation defined')
    })
  })
})
